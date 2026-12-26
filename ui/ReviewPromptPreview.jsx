import { useEffect, useState } from 'react'
import { launchOptions, loadWorkflowOptions, previewWorkflow, workflowAgent } from '../review-prompts.js'

// Resolves what a run would really use, before the owner starts it. It shows only a check that failed.
export function ReviewPromptPreview({ token, appId, choice, onResolved, onUnsupported }) {
  const [state,setState]=useState({loading:true})
  const [retry,setRetry]=useState(0)
  const optionKey = JSON.stringify(choice?.options || null)
  const agentKey = JSON.stringify(workflowAgent(choice?.agent) || null)
  useEffect(() => {
    if (!choice) return
    let alive=true; setState({loading:true});onResolved?.(null)
    async function resolve() {
      const data=await loadWorkflowOptions(token,appId)
      const options=launchOptions(choice, data.options, data.capabilities)
      const agent=workflowAgent(choice.agent)
      const preview=await previewWorkflow(token,appId,options,agent,choice.mode)
      if(choice.preview_sha256 && choice.preview_sha256!==preview.preview_sha256) throw new Error('The saved instructions or model changed. Ask the agent to prepare a fresh review link; nothing was started.')
      return {options,agent,preview,capabilities:data.capabilities}
    }
    // A Möbius without the core review routes answers 404: it supports none of
    // the optional workflows, which is not a check still in progress.
    resolve().then(value=>{if(alive){setState(value);onResolved?.(value)}}).catch(error=>{if(alive){setState({error:error.message});if(error?.status===404)onUnsupported?.()}})
    return()=>{alive=false}
  },[token,appId,choice?.request_id,choice?.mode,choice?.preview_sha256,optionKey,agentKey,retry])
  return state.error ? <p role="alert">Could not check this run: {state.error} <button className="co-btn co-btn-quiet" onClick={()=>setRetry(x=>x+1)}>Retry</button></p> : null
}
