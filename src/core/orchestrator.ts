import { execSync } from "node:child_process";
import type { Manifest, RoleConfig } from "../manifest/schema.js";
import { createAdapter } from "../adapters/registry.js";
import type { ExecuteRequest, Verdict, VerdictType } from "../adapters/base.js";
import { ArtifactStore, type StageArtifact } from "./artifacts.js";
import { log } from "./logger.js";
import { ReviewLoopExhausted, PipelineError } from "./errors.js";
import { z } from "zod";

const VS = z.object({verdict:z.enum(["APPROVE","REQUEST_CHANGES","FAIL"]),summary:z.string(),issues:z.array(z.object({file:z.string().optional(),line:z.number().optional(),severity:z.enum(["error","warning","info"]),message:z.string()})),instructions:z.string().optional()});

function parseVerdict(output:string):Verdict{
  const re = new RegExp(String.fromCharCode(96,96,96) + "jsons*([sS]*?)" + String.fromCharCode(96,96,96));
  const m1=output.match(re);
  if(m1?.[1]){try{return VS.parse(JSON.parse(m1[1]))}catch{}}
  const m2=output.match(new RegExp("{[sS]*"+String.fromCharCode(34)+"verdict"+String.fromCharCode(34)+"[sS]*}"));
  if(m2){try{return VS.parse(JSON.parse(m2[0]))}catch{}}
  const u=output.toUpperCase();
  let v:VerdictType="REQUEST_CHANGES";
  if(u.includes("APPROVE")||u.includes("LGTM"))v="APPROVE";
  else if(u.includes("FAIL"))v="FAIL";
  return{verdict:v,summary:output.slice(0,500),issues:[],instructions:v==="REQUEST_CHANGES"?output:undefined};
}

function getGitDiff():string{try{return execSync("git diff HEAD",{cwd:process.cwd(),encoding:"utf-8",timeout:10000})}catch{return""}}

const NL = String.fromCharCode(10);

function buildContext(task:string,m:Manifest,prev:Map<string,string>,iter?:number):string{
  const p:string[]=["# Task"+NL+task];
  if(m.context?.pass_git_diff!==false){const d=getGitDiff();if(d)p.push("# Git Diff"+NL+String.fromCharCode(96,96,96)+"diff"+NL+d.slice(0,10000)+NL+String.fromCharCode(96,96,96))}
  if(m.context?.pass_previous_artifacts!==false&&prev.size>0){for(const[r,o]of prev)p.push("# Previous ("+r+")"+NL+o.slice(0,5000))}
  if(iter!==undefined)p.push("# Iteration: "+iter);
  return p.join(NL+NL);
}

function buildReviewerPrompt(task:string,impl:string):string{return"You are an independent code reviewer."+NL+NL+"# Original Task"+NL+task+NL+NL+"# Implementation"+NL+impl.slice(0,10000)+NL+NL+"Respond with JSON: {verdict: APPROVE|REQUEST_CHANGES|FAIL, summary: ..., issues: [], instructions: ...}"}

export interface OrchestratorOptions{manifest:Manifest;task:string;workDir?:string;dryRun?:boolean;verbose?:boolean;onStageComplete?:(stage:StageArtifact)=>void}
export interface StageResult{role:string;agent:string;output:string;verdict?:Verdict;duration:number;model?:string}
export interface PipelineResult{runId:string;status:"completed"|"failed"|"aborted";stages:StageResult[];finalVerdict?:Verdict;iterations:number}

export class Orchestrator{
  private m:Manifest;private task:string;private wd?:string;private dry:boolean;private store:ArtifactStore;
  constructor(o:OrchestratorOptions){this.m=o.manifest;this.task=o.task;this.wd=o.workDir||process.cwd();this.dry=o.dryRun??false;this.store=new ArtifactStore()}
  async run():Promise<PipelineResult>{
    const run=this.store.createRun(this.task,"rolemux.yaml");log.stage("RoleMux Pipeline");log.info("Task: "+this.task.slice(0,100));
    const pipe=this.m.pipeline,prev=new Map<string,string>(),res:StageResult[]=[];
    const rr=this.m.review?.on_reject||"worker",mi=this.m.review?.max_iterations??3;let idx=0,iter=0;
    try{while(idx<pipe.length){const rn=pipe[idx]!,rc=this.m.roles[rn];
      if(!rc)throw new PipelineError("Role not found: "+rn);
      const isRev=rn==="reviewer"||(idx===pipe.length-1&&!!this.m.review);
      log.stage("Stage: "+rn+" (iter "+iter+")");log.role(rn,rc.agent);
      const prompt=this.buildPrompt(rn,prev,iter);
      const r=await this.execStage(run.runId,rn,rc,prompt);res.push(r);
      this.store.addStage(run.runId,{role:rn,agent:rc.agent,model:rc.model,prompt:prompt.slice(0,200),output:r.output,duration:r.duration,timestamp:new Date().toISOString(),iteration:iter});
      prev.set(rn,r.output);
      if(isRev){const v=parseVerdict(r.output);r.verdict=v;log.info("Verdict: "+v.verdict);
        if(v.verdict==="APPROVE"){this.store.completeRun(run.runId,"completed",v);return{runId:run.runId,status:"completed",stages:res,finalVerdict:v,iterations:iter+1}}
        if(v.verdict==="FAIL"){this.store.completeRun(run.runId,"failed",v);return{runId:run.runId,status:"failed",stages:res,finalVerdict:v,iterations:iter+1}}
        iter++;if(iter>=mi){log.error("Review loop exhausted after "+mi+" iterations");this.store.completeRun(run.runId,"aborted",v);throw new ReviewLoopExhausted(mi)}
        const wi=pipe.indexOf(rr);if(wi===-1){this.store.completeRun(run.runId,"failed",v);return{runId:run.runId,status:"failed",stages:res,finalVerdict:v,iterations:iter+1}}
        idx=wi;log.warn("REQUEST_CHANGES -> "+rr+" ("+iter+"/"+mi+")");continue;}
      idx++;}this.store.completeRun(run.runId,"completed");return{runId:run.runId,status:"completed",stages:res,iterations:iter+1}
    }catch(err){if(err instanceof ReviewLoopExhausted){this.store.completeRun(run.runId,"aborted");return{runId:run.runId,status:"aborted",stages:res,iterations:iter+1}}this.store.completeRun(run.runId,"failed");throw err}}
  private buildPrompt(rn:string,prev:Map<string,string>,iter:number):string{const rc=this.m.roles[rn]!;let p=rc.system_prompt?rc.system_prompt+NL+NL:"";p+=buildContext(this.task,this.m,prev,iter);if(rn==="reviewer")p=buildReviewerPrompt(this.task,prev.get("worker")||"");return p}
  private async execStage(_runId:string,rn:string,rc:RoleConfig,prompt:string):Promise<StageResult>{
    const a=createAdapter(rc.agent),d=await a.detect();if(!d.installed)throw new PipelineError("Agent not installed: "+rc.agent);
    if(this.dry){log.info("[DRY RUN] "+rc.agent);var dryOutput=rn==="reviewer"?"APPROVE: Dry run - no actual review.":"[DRY RUN]";return{role:rn,agent:rc.agent,output:dryOutput,duration:0}}
    const req:ExecuteRequest={prompt,role:rn,model:rc.model,workDir:this.wd,timeout:rc.timeout?rc.timeout*1000:undefined,effort:rc.effort,permissions:rc.permissions?{allowBash:rc.permissions.allow_bash,allowFileWrite:rc.permissions.allow_file_write}:undefined};
    const r=await a.execute(req);if(!r.success)log.error(rc.agent+" failed: "+r.error);else log.success(rc.agent+" done in "+Math.round(r.duration/1000)+"s");
    return{role:rn,agent:rc.agent,output:r.output,duration:r.duration,model:r.model}
  }
}
