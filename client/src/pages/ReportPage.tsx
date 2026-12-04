import { useEffect, useState } from "react"
import { useParams, useNavigate, useLocation } from "react-router-dom"
import { ArrowLeft } from "lucide-react"
import { Button } from "../components/ui/button"
import { Badge } from "../components/ui/badge"
import { ReportContent } from "../components/report/ReportContent"
import { ShareReportDialog } from "../components/report/ShareReportDialog"
import { useToast } from "../hooks/useToast"

import { getReport } from "../api/reports";

export interface Report {
  job_id: string;
  share_proof?: string;
  topic: string;
  refined_topic?: string; // Make it optional for backward compatibility
  selected_source_count?: number;
  user_preferences: {
    focus: string;
    depth: number;
    tone: string;
  };
  timestamp: string;
  final_report_data: {
    search: any[];
    profiling: any[];
    selection: any[];
    synthesis: string;
    editing: string;
  };
}

export function ReportPage() {
  const { id } = useParams<{ id: string }>(); // `id` is now the job_id
  const navigate = useNavigate();
  const location = useLocation(); // Use useLocation hook
  const { toast } = useToast();
  const [report, setReport] = useState<Report | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchReport = async () => {
      setLoading(true);
      if (!id) {
        toast({
          title: "Report Not Found",
          description: "No report ID provided.",
          variant: "destructive",
        });
        navigate("/");
        setLoading(false);
        return;
      }

      // Priority 1: Report data passed via navigation state
      if (location.state?.report) {
        setReport(location.state.report);
        setLoading(false);
        return;
      }

      // Priority 2: Fetch from API (for logged-in users)
      try {
        const fetchedReport = await getReport(id);
        setReport(fetchedReport);
        setLoading(false);
        return;
      } catch (apiError) {
        // This is expected to fail for guest users, so we continue
        console.warn(`API fetch failed for report ${id}. This is expected for guest users. Checking session storage next.`);
      }

      // Priority 3: Check session storage (for guest users on page reload)
      const guestHistoryString = sessionStorage.getItem('guestReportHistory');
      if (guestHistoryString) {
        try {
          const guestHistory: Report[] = JSON.parse(guestHistoryString);
          const reportFromSession = guestHistory.find(r => r.job_id === id);
          if (reportFromSession) {
            setReport(reportFromSession);
            setLoading(false);
            return;
          }
        } catch (e) {
          console.error("Failed to parse guest history from session storage", e);
        }
      }

      // If all methods fail, the report is not found
      toast({
        title: "Report Not Found",
        description: "Could not find the specified report.",
        variant: "destructive",
      });
      navigate("/");
      setLoading(false);
    };

    fetchReport();
  }, [id, navigate, toast, location.state]);

  if (loading) {
    return (
      <div className="report-page">
        <div className="animate-pulse space-y-4">
          <div className="h-8 bg-muted rounded w-1/3"></div>
          <div className="h-4 bg-muted rounded w-2/3"></div>
          <div className="h-64 bg-muted rounded"></div>
        </div>
      </div>
    )
  }

  if (!report) {
    return (
      <div className="report-page">
        <h1 className="text-2xl font-bold text-muted-foreground">Report not found</h1>
      </div>
    )
  }

  // Older history entries discarded the selection, so an empty legacy array is ambiguous.
  const sourceCount = report.selected_source_count ?? (report.final_report_data.selection?.length || undefined);

  return (
    <article className="report-page">
      <div className="report-actions">
        <Button variant="ghost" onClick={() => navigate("/")} className="gap-2">
          <ArrowLeft className="h-4 w-4" />
          Back to home
        </Button>
        <div className="report-tools">
          <ShareReportDialog key={report.job_id} report={report} />
        </div>
      </div>

      <header className="report-heading">
        <h1>{report.refined_topic || report.topic}</h1>
        <div className="flex flex-wrap gap-2">
          <Badge variant="secondary">{report.user_preferences.focus}</Badge>
          <Badge variant="secondary">Depth: {report.user_preferences.depth}/3</Badge>
          <Badge variant="secondary">{report.user_preferences.tone}</Badge>
        </div>
        <p className="text-sm text-muted-foreground">
          Generated on {new Date(report.timestamp).toLocaleDateString()}
          {sourceCount !== undefined && ` • ${sourceCount} ${sourceCount === 1 ? "source" : "sources"} selected`}
        </p>
      </header>

      <div id="report-content">
        <ReportContent content={report.final_report_data.editing} />
      </div>
    </article>
  )
}
