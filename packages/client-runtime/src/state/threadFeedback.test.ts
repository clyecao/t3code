import { describe, expect, it } from "vite-plus/test";
import { MessageId } from "@t3tools/contracts";
import { AsyncResult } from "effect/reactivity";

import {
  codexFeedbackNotice,
  submitCodexFeedback,
  type CodexFeedbackSubmission,
} from "./threadFeedback.ts";

describe("submitCodexFeedback", () => {
  const submission = {
    id: MessageId.make("feedback-message-1"),
    command: "/feedback The agent stopped early.",
    createdAt: "2026-08-23T00:00:00.000Z",
  } as const;

  it("reports save progress and clears the draft before the save finishes", async () => {
    let draft: string = submission.command;
    let finishSave:
      | ((result: ReturnType<typeof AsyncResult.success<{ feedbackId: string }>>) => void)
      | undefined;
    const states: CodexFeedbackSubmission[] = [];
    const save = new Promise<ReturnType<typeof AsyncResult.success<{ feedbackId: string }>>>(
      (resolve) => {
        finishSave = resolve;
      },
    );

    const result = submitCodexFeedback({
      submission,
      clearDraft: () => {
        draft = "";
      },
      onUpdate: (state) => states.push(state),
      save: () => {
        expect(draft).toBe("");
        return save;
      },
    });

    expect(draft).toBe("");
    expect(states).toEqual([{ ...submission, status: "saving" }]);
    expect(codexFeedbackNotice(states[0]!)).toEqual({
      title: "Saving feedback locally...",
      description: undefined,
    });

    draft = "Keep this newer message.";
    finishSave?.(AsyncResult.success({ feedbackId: "codex-thread-1" }));
    await result;

    expect(draft).toBe("Keep this newer message.");
    expect(states.at(-1)).toEqual({
      ...submission,
      status: "saved",
      feedbackId: "codex-thread-1",
    });
    expect(codexFeedbackNotice(states.at(-1)!)?.description).toContain("codex-thread-1");
  });
});
