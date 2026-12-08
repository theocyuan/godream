import type { CorpusPost, DraftOptions, Idea, PersonaProfile, Theme } from "../types";

function cleanClaim(text: string) {
  return text.replace(/\s+/g, " ").trim().replace(/[。；;]$/, "");
}

function extractEvidence(post: CorpusPost, claim: string) {
  return post.text
    .replace(/\r/g, "")
    .split(/(?<=[。！？!?])\s*|\n+/)
    .map((line) =>
      line
        .replace(/^\s*(?:[-•·]|\d+[.、)）])\s*/, "")
        .replace(/\s+/g, " ")
        .trim(),
    )
    .filter((line) => line.length >= 16 && line.length <= 82)
    .filter((line) => !claim.includes(line) && !line.includes(claim))
    .slice(0, 3);
}

function trimToLength(text: string, max: number) {
  if (text.length <= max) return text;
  const clipped = text.slice(0, max - 1);
  const boundary = Math.max(
    clipped.lastIndexOf("。"),
    clipped.lastIndexOf("；"),
    clipped.lastIndexOf("，"),
  );
  return `${clipped.slice(0, boundary > max * 0.55 ? boundary + 1 : clipped.length)}…`;
}

export function generateDraft(
  idea: Idea,
  post: CorpusPost,
  theme: Theme | undefined,
  profile: PersonaProfile,
  options: DraftOptions,
) {
  const claim = cleanClaim(idea.text);
  const evidence = extractEvidence(post, idea.text);
  const themeName = theme?.shortLabel ?? "判断";

  if (options.platform === "x") {
    const openings = {
      observe: "最近反复想到一件事：",
      sharp: "大多数人对这件事的理解，可能刚好相反。",
      story: "这几年做过最有用的一次改变，是想明白了这件事：",
    };
    const closings = {
      observe: `这也是我一直在练习的${themeName}：少一点反应，多一点判断。`,
      sharp: `真正的差距，不在知道多少，而在你是否有一套稳定的${themeName}顺序。`,
      story: `后来我发现，${themeName}不是想出来的，是在一次次真实选择里被校准出来的。`,
    };
    const supporting =
      options.length === "short"
        ? ""
        : evidence[0]
          ? `\n\n${evidence[0]}`
          : "";
    const longer =
      options.length === "long" && evidence[1] ? `\n\n${evidence[1]}` : "";
    return trimToLength(
      `${openings[options.tone]}\n\n${claim}。${supporting}${longer}\n\n${closings[options.tone]}`,
      options.length === "short" ? 250 : options.length === "medium" ? 420 : 640,
    );
  }

  const observations = {
    observe: `把最近关于「${themeName}」的记录重新读了一遍，有一个判断越来越清楚。`,
    sharp: `我们太容易把「${themeName}」当成一个知识问题，但它其实是一个排序问题。`,
    story: `关于「${themeName}」，我真正开始有感觉，不是因为读到了什么，而是因为同一个问题第三次出现在生活里。`,
  };
  const ending = {
    observe: "我不觉得这是唯一答案，但它已经足够改变我下一次选择的顺序。",
    sharp: "所以真正要问的不是「我还能做什么」，而是「什么值得被我反复做」。",
    story: `后来我把它写进了自己的工作系统。不是为了显得自律，只是想让正确的事，更少依赖当天的状态。\n\n—— ${profile.name}`,
  };
  const bullets = evidence
    .slice(0, options.length === "short" ? 1 : options.length === "medium" ? 2 : 3)
    .map((line) => `· ${line}`)
    .join("\n");

  return `${observations[options.tone]}\n\n${claim}。\n\n${bullets}${bullets ? "\n\n" : ""}${ending[options.tone]}`;
}

export function countPostLength(text: string) {
  return text.replace(/\s/g, "").length;
}
