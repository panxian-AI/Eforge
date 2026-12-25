import { useCallback, useEffect, useMemo, useState, type CSSProperties } from "react";
import type { GameState } from "../../game/types";
import { computeEforgeScore, formatEforgeScore } from "../../eforge/score";
import {
  LEADERBOARD_DEFAULT_LIMIT,
  LEADERBOARD_NICKNAME_MAX_LENGTH,
  fetchLeaderboard,
  normalizeLeaderboardNickname,
  normalizeLeaderboardSnapshot,
  readOrCreateClientId,
  readStoredNickname,
  submitLeaderboardScore,
  writeStoredNickname,
  type LeaderboardSnapshot,
} from "../../eforge/leaderboard";

export interface LeaderboardPanelProps {
  state: GameState;
  onClose: () => void;
}

const panelStyle: CSSProperties = {
  position: "fixed",
  top: 0,
  right: 0,
  bottom: 0,
  width: "min(440px, 100vw)",
  zIndex: 72,
  background: "rgba(10, 16, 15, 0.97)",
  borderLeft: "1px solid rgba(120, 200, 190, 0.4)",
  color: "#d8efea",
  display: "flex",
  flexDirection: "column",
  fontSize: 12,
};

const cardStyle: CSSProperties = {
  background: "rgba(24, 38, 36, 0.72)",
  border: "1px solid rgba(120, 200, 190, 0.26)",
  borderRadius: 8,
  padding: "8px 10px",
  display: "flex",
  flexDirection: "column",
  gap: 6,
};

const buttonStyle: CSSProperties = {
  padding: "3px 10px",
  borderRadius: 6,
  border: "1px solid rgba(120, 200, 190, 0.55)",
  background: "rgba(40, 96, 88, 0.42)",
  color: "#eaf7f4",
  cursor: "pointer",
  fontSize: 12,
};

const inputStyle: CSSProperties = {
  flex: 1,
  minWidth: 0,
  padding: "3px 8px",
  borderRadius: 6,
  border: "1px solid rgba(120, 200, 190, 0.45)",
  background: "rgba(8, 14, 13, 0.9)",
  color: "#eaf7f4",
  fontSize: 12,
};

/**
 * 在线排行榜面板（web 站）。
 * 综合分由 `computeEforgeScore(state)` 在本机实时算出；面板只提交昵称 + 综合分并拉取榜单。
 * 桌面版（Electron）按 M9 裁剪清单不渲染本入口（由调用方门控）。
 */
export function LeaderboardPanel({ state, onClose }: LeaderboardPanelProps) {
  const score = useMemo(() => computeEforgeScore(state), [state]);
  const [clientId] = useState<string>(() => readOrCreateClientId());
  const [nickname, setNickname] = useState<string>(() => readStoredNickname());
  const [snapshot, setSnapshot] = useState<LeaderboardSnapshot | null>(null);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [offlineMessage, setOfflineMessage] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [noticeTone, setNoticeTone] = useState<"info" | "error">("info");

  const refresh = useCallback(async (currentClientId: string) => {
    setLoading(true);
    try {
      const next = await fetchLeaderboard({ limit: LEADERBOARD_DEFAULT_LIMIT, clientId: currentClientId });
      setSnapshot(next);
      setOfflineMessage(null);
    } catch (error) {
      setOfflineMessage(error instanceof Error ? error.message : "排行榜暂时不可用");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh(clientId);
  }, [clientId, refresh]);

  const handleSubmit = useCallback(async () => {
    const normalized = normalizeLeaderboardNickname(nickname);
    if (!normalized) {
      setNoticeTone("error");
      setNotice("请先填写昵称（1–16 个字符）");
      return;
    }
    if (score.total <= 0) {
      setNoticeTone("error");
      setNotice("当前综合分还是 0：先采点资源、造点东西再来上榜");
      return;
    }
    setSubmitting(true);
    setNotice(null);
    const result = await submitLeaderboardScore({ nickname: normalized, score: score.total, clientId });
    setSubmitting(false);
    if (!result.ok) {
      setNoticeTone("error");
      setNotice(result.error);
      return;
    }
    setNickname(normalized);
    writeStoredNickname(normalized);
    setSnapshot(normalizeLeaderboardSnapshot({ entries: result.entries, total: result.total }));
    setOfflineMessage(null);
    setNoticeTone("info");
    if (result.improved) {
      setNotice(result.rank ? `已提交 · 当前第 ${result.rank} 名` : "已提交 · 成绩已记入榜单");
    } else {
      setNotice(`未超过你的个人最佳（${formatEforgeScore(result.best)}），榜单未变化`);
    }
  }, [clientId, nickname, score.total]);

  return (
    <div className="eforge-leaderboard-panel" data-eforge-leaderboard="true" style={panelStyle}>
      <header style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", padding: "10px 12px", borderBottom: "1px solid rgba(120, 200, 190, 0.3)" }}>
        <strong style={{ fontSize: 14, color: "#8fd6c8" }}>综合分排行榜</strong>
        <span style={{ opacity: 0.75 }}>本机计分 · 云端只存昵称与分数</span>
        <button type="button" data-leaderboard-close="true" onClick={onClose} style={{ ...buttonStyle, marginLeft: "auto" }}>关闭</button>
      </header>

      <div style={{ flex: 1, overflowY: "auto", padding: 12, display: "flex", flexDirection: "column", gap: 10 }}>
        <div style={cardStyle} data-leaderboard-score={score.total}>
          <div style={{ display: "flex", alignItems: "baseline", gap: 8, flexWrap: "wrap" }}>
            <span style={{ opacity: 0.85 }}>我的综合分</span>
            <strong style={{ fontSize: 20, color: "#8fd6c8" }} data-leaderboard-total="true">{formatEforgeScore(score.total)}</strong>
            <span style={{ opacity: 0.65 }}>本机实时计算，不上传存档</span>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(120px, 1fr))", gap: 4, opacity: 0.9 }}>
            <span data-leaderboard-part="production">累计产出 {formatEforgeScore(score.raw.producedItems)}</span>
            <span data-leaderboard-part="tech">科技 {formatEforgeScore(score.breakdown.tech)}（{score.raw.completedTechs} 项）</span>
            <span data-leaderboard-part="build">地区建设 {formatEforgeScore(score.breakdown.build)}</span>
            <span data-leaderboard-part="level">地区等级 {formatEforgeScore(score.breakdown.level)}（Lv.{score.raw.regionLevel}）</span>
            <span data-leaderboard-part="modules">模块 {formatEforgeScore(score.breakdown.modules)}（{score.raw.unlockedModules} 个）</span>
          </div>
        </div>

        <div style={cardStyle}>
          <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
            <label htmlFor="eforge-leaderboard-nickname" style={{ opacity: 0.85 }}>昵称</label>
            <input
              id="eforge-leaderboard-nickname"
              data-leaderboard-nickname="true"
              value={nickname}
              maxLength={LEADERBOARD_NICKNAME_MAX_LENGTH}
              placeholder="1–16 个字符"
              onChange={(event) => setNickname(event.target.value)}
              style={inputStyle}
            />
            <button
              type="button"
              data-leaderboard-submit="true"
              disabled={submitting}
              onClick={() => void handleSubmit()}
              style={{ ...buttonStyle, opacity: submitting ? 0.6 : 1, cursor: submitting ? "default" : "pointer" }}
            >
              {submitting ? "提交中…" : "提交成绩"}
            </button>
            <button
              type="button"
              data-leaderboard-refresh="true"
              disabled={loading}
              onClick={() => void refresh(clientId)}
              style={{ ...buttonStyle, opacity: loading ? 0.6 : 1 }}
            >
              {loading ? "刷新中…" : "刷新"}
            </button>
          </div>
          {notice ? (
            <span role="status" data-leaderboard-notice={noticeTone} style={{ color: noticeTone === "error" ? "#f0a28f" : "#8fd6c8" }}>{notice}</span>
          ) : null}
        </div>

        <div style={cardStyle}>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <strong style={{ color: "#8fd6c8" }}>榜首</strong>
            {snapshot ? <span style={{ opacity: 0.7 }}>共 {snapshot.total} 条记录</span> : null}
          </div>
          {offlineMessage ? (
            <span role="status" data-leaderboard-offline="true" style={{ color: "#f0b35a" }}>
              排行榜暂时连不上（{offlineMessage}）。游戏本身不受影响，全部计算仍在本机进行。
            </span>
          ) : null}
          {!snapshot && loading ? <span style={{ opacity: 0.75 }}>正在读取榜单…</span> : null}
          {snapshot && snapshot.entries.length === 0 ? <span style={{ opacity: 0.75 }}>还没有人上榜，来做第一个。</span> : null}
          {snapshot && snapshot.entries.length > 0 ? (
            <ol style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 3 }}>
              {snapshot.entries.map((entry) => (
                <li
                  key={`${entry.rank}-${entry.nickname}-${entry.submittedAt}`}
                  data-leaderboard-rank={entry.rank}
                  data-leaderboard-you={entry.you ? "true" : "false"}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                    padding: "3px 6px",
                    borderRadius: 6,
                    background: entry.you ? "rgba(60, 130, 120, 0.32)" : "rgba(8, 14, 13, 0.45)",
                  }}
                >
                  <span style={{ width: 28, textAlign: "right", opacity: 0.8 }}>{entry.rank}</span>
                  <span style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {entry.nickname}{entry.you ? "（我）" : ""}
                  </span>
                  <strong style={{ color: "#8fd6c8" }}>{formatEforgeScore(entry.score)}</strong>
                </li>
              ))}
            </ol>
          ) : null}
        </div>

        <span style={{ opacity: 0.65, lineHeight: 1.6 }}>
          计分口径（v{score.formula}）：累计产出件数 + 已解锁科技 × 500 + 地区建设值 + 地区等级 × 2000 + 已解锁模块 × 300。
          所有计算都在你的浏览器里完成，提交内容只有昵称和这一个综合分。
        </span>
      </div>
    </div>
  );
}
