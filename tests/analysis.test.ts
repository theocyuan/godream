import { describe, expect, it } from "vitest";
import { analyzeCorpus } from "../src/lib/analysis";
import { demoCorpus } from "../src/data/demo";

describe("analyzeCorpus", () => {
  it("finds themes, traceable ideas and an action", () => {
    const result = analyzeCorpus(demoCorpus.posts);

    expect(result.stats.posts).toBe(demoCorpus.posts.length);
    expect(result.stats.sourceCount).toBe(5);
    expect(result.themes.length).toBeGreaterThanOrEqual(4);
    expect(result.ideas.length).toBeGreaterThanOrEqual(6);
    expect(result.action.evidenceIds.length).toBeGreaterThan(0);
    expect(result.postById.has(result.action.evidenceIds[0])).toBe(true);
  });

  it("extracts repeatable workflows with ordered steps", () => {
    const result = analyzeCorpus(demoCorpus.posts);

    expect(result.workflows.length).toBeGreaterThanOrEqual(4);
    expect(result.workflows[0].steps.length).toBeGreaterThanOrEqual(3);
    expect(result.workflows[0].steps[0].title.length).toBeGreaterThan(0);
  });
});
