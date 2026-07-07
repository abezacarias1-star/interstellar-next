// Visual-only port of the Communication Array (Orbital Practice pod).
// Web Speech API wiring will land in a later sprint — this matches the
// initial DOM state of the legacy resources.html for CSS parity.

import { Gauge, Hash, Mic, RadioTower, Shuffle, Square, Timer, TriangleAlert } from "lucide-react";
import Icon from "@/components/ui/Icon";
export default function CommArray() {
  return (
    <section
      className="content-panel training-pod"
      id="trainingPod"
      aria-label="Orbital Practice"
    >
      <header className="pod-head">
        <p className="pod-eyebrow">
          <Icon icon={RadioTower} /> Orbital Practice
        </p>
        <h2 className="pod-title">Communication Array</h2>
        <p className="pod-subtitle" id="podPackLabel">
          Drill pack calibrating…
        </p>
      </header>

      <div className="pod-prompt" id="podPrompt">
        <span className="prompt-step" id="podPromptStep">
          Ready
        </span>
        <p className="prompt-body" id="podPromptBody">
          Click <strong>Start Practice</strong> to receive your first mission
          brief. Speak naturally — the array will listen.
        </p>
        <button type="button" className="pod-reroll" id="podReroll" hidden>
          <Icon icon={Shuffle} /> New Prompt
        </button>
      </div>

      <div className="pod-array" id="podArray" aria-hidden="true">
        <canvas id="podCanvas" />
        <div className="array-core">
          <div className="core-ring ring-1" />
          <div className="core-ring ring-2" />
          <div className="core-dot">
            <Icon icon={Mic} />
          </div>
        </div>
        <span className="array-status" id="podArrayStatus">
          Offline
        </span>
      </div>

      <div className="pod-signal">
        <div className="sig-row">
          <span className="sig-label">Signal</span>
          <div className="sig-bar">
            <div className="sig-fill" id="sigFill" />
          </div>
          <span className="sig-value" id="sigValue">
            Idle
          </span>
        </div>
        <div className="sig-stats">
          <span>
            <Icon icon={Timer} />{" "}
            <strong id="sigTime">0:00</strong>
          </span>
          <span>
            <Icon icon={Gauge} />{" "}
            <strong id="sigWpm">—</strong> wpm
          </span>
          <span>
            <Icon icon={Hash} />{" "}
            <strong id="sigWords">0</strong> words
          </span>
        </div>
      </div>

      <div className="pod-transcript" id="podTranscript" aria-live="polite">
        <p className="transcript-placeholder">
          Your transcript will stream here once the array is online…
        </p>
      </div>

      <div className="pod-controls">
        <button
          type="button"
          className="pod-btn pod-start"
          id="podStart"
          disabled
        >
          <span className="btn-pulse" aria-hidden="true" />
          <Icon icon={Mic} />
          <span>Start Practice</span>
        </button>
        <button type="button" className="pod-btn pod-stop" id="podStop" hidden>
          <Icon icon={Square} />
          <span>End Session</span>
        </button>
      </div>

      <p className="pod-unsupported" id="podUnsupported" hidden>
        <Icon icon={TriangleAlert} />
        Voice practice needs Chrome, Edge, or Safari with microphone access.
      </p>
    </section>
  );
}
