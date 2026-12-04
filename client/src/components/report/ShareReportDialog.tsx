import { useEffect, useState } from "react"
import { Link2 } from "lucide-react"
import { manageReportShare, type ShareAction } from "../../api/reportSharing"
import type { Report } from "../../pages/ReportPage"
import { Button } from "../ui/button"
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger,
} from "../ui/dialog"
import { Input } from "../ui/input"

function ShareControls({ report }: { report: Report }) {
  const [url, setUrl] = useState<string | null>(null)
  const [pending, setPending] = useState<ShareAction | null>("status")
  const [ready, setReady] = useState(false)
  const [error, setError] = useState("")
  const [notice, setNotice] = useState("")
  const [request, setRequest] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    manageReportShare(report, "status", controller.signal)
      .then(link => {
        if (controller.signal.aborted) return
        setUrl(link)
        setReady(true)
      })
      .catch(failure => {
        if (!controller.signal.aborted) setError(failure instanceof Error ? failure.message : "Try again shortly.")
      })
      .finally(() => {
        if (!controller.signal.aborted) setPending(null)
      })
    return () => controller.abort()
  }, [report, request])

  const update = async (action: "publish" | "revoke") => {
    setPending(action)
    setError("")
    setNotice("")
    try {
      const link = await manageReportShare(report, action)
      setUrl(link)
      setNotice(link ? "Share link created." : "Share link turned off.")
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Try again shortly.")
    } finally {
      setPending(null)
    }
  }

  const copy = async () => {
    if (!url) return
    try {
      await navigator.clipboard.writeText(url)
      setNotice("Link copied.")
    } catch {
      setNotice("Select the link above and copy it.")
    }
  }

  return (
    <>
      {url && (
        <div className="space-y-2">
          <Input aria-label="Public report link" value={url} readOnly onFocus={event => event.currentTarget.select()} />
          <div className="flex flex-wrap gap-2">
            <Button onClick={copy} disabled={pending !== null}>Copy link</Button>
            <Button asChild variant="outline">
              <a href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`}
                target="_blank" rel="noopener noreferrer">Share on LinkedIn</a>
            </Button>
          </div>
        </div>
      )}
      {pending === "status" && <p className="text-sm" role="status">Checking share link…</p>}
      {error && <p className="text-sm text-destructive" role="alert">{error}</p>}
      {notice && <p className="text-sm text-muted-foreground" role="status">{notice}</p>}
      {ready && (url ? (
        <Button variant="ghost" className="justify-self-start px-0" disabled={pending !== null}
          onClick={() => update("revoke")}>{pending === "revoke" ? "Turning off…" : "Turn off link"}</Button>
      ) : (
        <Button className="justify-self-start" disabled={pending !== null}
          onClick={() => update("publish")}>{pending === "publish" ? "Creating link…" : "Create share link"}</Button>
      ))}
      {!ready && error && (
        <Button variant="outline" className="justify-self-start" onClick={() => {
          setError("")
          setPending("status")
          setRequest(value => value + 1)
        }}>Try again</Button>
      )}
    </>
  )
}

export function ShareReportDialog({ report }: { report: Report }) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm" className="gap-2">
          <Link2 className="h-4 w-4" aria-hidden="true" />
          Share report
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Share report</DialogTitle>
          <DialogDescription>
            Anyone with the link can read this report. You can turn the link off here.
          </DialogDescription>
        </DialogHeader>
        <ShareControls report={report} />
      </DialogContent>
    </Dialog>
  )
}
