import { supabase } from "../lib/supabaseClient"
import type { Report } from "../pages/ReportPage"

export type ShareAction = "status" | "publish" | "revoke"
const unavailable = "Sharing is temporarily unavailable. Try again shortly."

export async function manageReportShare(report: Report, action: ShareAction, signal?: AbortSignal) {
  const headers: Record<string, string> = { "Content-Type": "application/json" }
  if (!report.share_proof) {
    const { data: { session } } = await supabase.auth.getSession()
    if (session) headers.Authorization = `Bearer ${session.access_token}`
  }

  const response = await fetch(`/api/report-sharing/${encodeURIComponent(report.job_id)}/${action}`, {
    method: "POST",
    headers,
    cache: "no-store",
    signal,
    body: JSON.stringify({
      proof: report.share_proof,
      ...(report.share_proof && action === "publish" ? {
        title: report.refined_topic || report.topic,
        markdown: report.final_report_data.editing,
      } : {}),
    }),
  }).catch(error => {
    if (signal?.aborted) throw error
    throw new Error(unavailable)
  })
  const result = await response.json().catch(() => null)
  if (!response.ok || !result || (result.id !== null && typeof result.id !== "string") ||
      (action === "publish" && !result.id)) {
    throw new Error(typeof result?.detail === "string"
      ? result.detail
      : unavailable)
  }
  return result.id ? new URL(`/s/${encodeURIComponent(result.id)}`, window.location.origin).href : null
}
