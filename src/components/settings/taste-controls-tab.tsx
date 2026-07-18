'use client'

import { Sliders } from 'lucide-react'

export interface TasteForm {
  designVariance: number
  motionIntensity: number
  visualDensity: number
}

interface Props {
  form: TasteForm
  onChange: (next: TasteForm) => void
}

const KNOBS: {
  key: keyof TasteForm
  label: string
  desc: string
  low: string
  high: string
}[] = [
  {
    key: 'designVariance',
    label: 'Design Variance',
    desc: '允许 AI 偏离设计系统的程度。低=严格遵循 token，高=更多创意探索。',
    low: 'Strict',
    high: 'Creative',
  },
  {
    key: 'motionIntensity',
    label: 'Motion Intensity',
    desc: 'UI 动效的强度。低=极简过渡，高=丰富动画。',
    low: 'Minimal',
    high: 'Expressive',
  },
  {
    key: 'visualDensity',
    label: 'Visual Density',
    desc: '界面元素的紧凑程度。低=宽松透气，高=紧凑信息密度。',
    low: 'Spacious',
    high: 'Compact',
  },
]

export default function TasteControls({ form, onChange }: Props) {
  const setKnob = (key: keyof TasteForm, value: number) => {
    onChange({ ...form, [key]: value })
  }

  return (
    <section className="space-y-5">
      <div className="flex items-center gap-2">
        <Sliders className="size-4 text-muted-foreground" />
        <h3 className="text-sm font-medium">Taste Controls</h3>
      </div>
      <p className="text-xs leading-5 text-muted-foreground">
        Taste-skill style knobs that influence how AI agents generate frontend code.
        These values are injected into the agent&apos;s system prompt to steer design decisions.
      </p>

      <div className="grid gap-5">
        {KNOBS.map((knob) => {
          const val = form[knob.key] ?? 50
          return (
            <div key={knob.key}>
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium">{knob.label}</label>
                <span className="text-xs tabular-nums text-muted-foreground">{val}</span>
              </div>
              <p className="mb-2 text-[11px] leading-4 text-muted-foreground">{knob.desc}</p>
              <input
                type="range"
                min={0}
                max={100}
                value={val}
                onChange={(e) => setKnob(knob.key, Number(e.target.value))}
                className="w-full accent-primary"
              />
              <div className="flex justify-between text-[10px] text-muted-foreground">
                <span>{knob.low}</span>
                <span>{knob.high}</span>
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}
