import { useState, type ReactElement } from "react"
import { ChevronDown, ChevronUp, HelpCircle, Settings2 } from "lucide-react"
import { Button } from "../ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../ui/select"
import { Slider } from "../ui/slider"
import { Tooltip, TooltipContent, TooltipPortal, TooltipProvider, TooltipTrigger } from "../ui/tooltip"
import type { ReportPreferences } from "../../pages/HomePage"

interface PreferencesPanelProps {
  preferences: ReportPreferences
  onChange: (preferences: ReportPreferences) => void
}

const focusOptions = [
  { value: "Just the Facts", description: "Focus on verifiable information and concrete data" },
  { value: "Human Impact", description: "Focus on personal stories and community effects" },
  { value: "The Clash", description: "Focus on the central dispute and each side's core arguments" },
  { value: "Hidden Angles", description: "Focus on underreported context and overlooked details" },
  { value: "The Money Trail", description: "Focus on financial data and economic stakeholders" },
]

const toneOptions = [
  { value: "Grandma Mode", description: "Warm, wise, and easy-to-understand" },
  { value: "Gen Z Mode", description: "Real, relevant, and actually interesting" },
  { value: "Express Mode", description: "Maximum information density, zero fluff" },
  { value: "Commentary Mode", description: "Sharp, insightful, and conversational" },
]

const depthOptions = {
  1: { label: "Quick Summary", description: "A brief overview with only the key points." },
  2: { label: "Balanced Report", description: "A balanced report with essential information." },
  3: { label: "Deep Dive", description: "A comprehensive deep-dive with all available insights." },
}

function PreferenceHint({ description, children }: { description: string; children: ReactElement }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipPortal>
        <TooltipContent
          collisionPadding={12}
          className="z-[60] w-max max-w-[min(18rem,var(--radix-tooltip-content-available-width))] whitespace-normal text-xs"
        >
          {description}
        </TooltipContent>
      </TooltipPortal>
    </Tooltip>
  )
}

function PreferenceLabel({ label, description }: { label: string; description: string }) {
  return (
    <PreferenceHint description={description}>
      <button type="button" className="flex cursor-help items-center gap-2 text-sm font-medium">
        {label}
        <HelpCircle aria-hidden="true" className="h-3 w-3 text-muted-foreground" />
      </button>
    </PreferenceHint>
  )
}

interface PreferenceSelectProps {
  label: string
  description: string
  options: Array<{ value: string; description: string }>
  value: string
  onChange: (value: string) => void
}

function PreferenceSelect({ label, description, options, value, onChange }: PreferenceSelectProps) {
  return (
    <div className="min-w-0 space-y-2">
      <PreferenceLabel label={label} description={description} />
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger aria-label={label}>
          <SelectValue>{value}</SelectValue>
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <PreferenceHint key={option.value} description={option.description}>
              <SelectItem value={option.value} textValue={option.value}>
                <span className="flex items-center gap-2">
                  {option.value}
                  <HelpCircle aria-hidden="true" className="h-3 w-3 shrink-0 text-muted-foreground" />
                </span>
              </SelectItem>
            </PreferenceHint>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}

export function PreferencesPanel({ preferences, onChange }: PreferencesPanelProps) {
  const [isExpanded, setIsExpanded] = useState(false)
  const depth = depthOptions[preferences.depth as keyof typeof depthOptions] ?? depthOptions[1]

  return (
    <TooltipProvider>
      <div className="bg-white/50 backdrop-blur-sm border border-border/50 rounded-lg">
        <div className="px-3">
          <Button
            type="button"
            variant="ghost"
            aria-expanded={isExpanded}
            onClick={() => setIsExpanded(!isExpanded)}
            className="w-full justify-between h-auto p-0"
          >
            <div className="flex items-center gap-2">
              <Settings2 className="h-4 w-4" />
              <span className="font-medium">Personalize your report</span>
            </div>
            {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </Button>

          {isExpanded && (
            <div className="mt-3 grid gap-6 pb-4 md:grid-cols-3">
              <PreferenceSelect
                label="Focus"
                description="Choose the main perspective for your report"
                options={focusOptions}
                value={preferences.focus}
                onChange={(focus) => onChange({ ...preferences, focus })}
              />

              <div className="space-y-2">
                <PreferenceLabel label={`Depth: ${depth.label}`} description={depth.description} />
                <div className="px-2">
                  <PreferenceHint description={depth.description}>
                    <Slider
                      value={[preferences.depth]}
                      onValueChange={(value) => onChange({ ...preferences, depth: value[0] })}
                      min={1}
                      max={3}
                      step={1}
                    />
                  </PreferenceHint>
                  <div className="mt-1 flex justify-between text-xs text-muted-foreground">
                    <span>Quick</span>
                    <span>Deep</span>
                  </div>
                </div>
              </div>

              <PreferenceSelect
                label="Tone"
                description="Select the writing style for your report"
                options={toneOptions}
                value={preferences.tone}
                onChange={(tone) => onChange({ ...preferences, tone })}
              />
            </div>
          )}
        </div>
      </div>
    </TooltipProvider>
  )
}
