import { useEffect, useId, useState, type RefObject } from "react";
import { formatTime } from "media-chrome/dist/utils/time.js";

// Media Chrome formats zero as "unknown time" and doesn't translate its time
// phrases. The visible clock and the native seek control share one time source.
export function Timeline({
  videoRef,
}: {
  videoRef: RefObject<HTMLVideoElement | null>;
}) {
  const clockId = useId();
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const refresh = () => {
      setTime(video.currentTime);
      setDuration(Number.isFinite(video.duration) ? video.duration : 0);
    };
    const events = ["timeupdate", "seeking", "seeked", "durationchange"];
    for (const event of events) video.addEventListener(event, refresh);
    refresh();
    return () => {
      for (const event of events) video.removeEventListener(event, refresh);
    };
  }, [videoRef]);
  const position = formatTime(time);
  const total = duration ? formatTime(duration) : "–:––";
  const label = duration ? position + " из " + total : "Загрузка видео";
  const played = duration ? (time / duration) * 100 : 0;
  return (
    <>
      <input
        type="range"
        aria-label="Перемотка"
        aria-valuetext={label}
        aria-describedby={clockId}
        disabled={!duration}
        min={0}
        max={duration}
        value={time}
        step="any"
        onChange={(event) => {
          const value = event.currentTarget.valueAsNumber;
          setTime(value);
          if (videoRef.current) videoRef.current.currentTime = value;
        }}
        onKeyDownCapture={(event) => {
          // The controller also binds the arrow keys to seek and volume.
          const video = videoRef.current;
          if (!video || !event.key.startsWith("Arrow")) return;
          event.preventDefault();
          event.stopPropagation();
          const forward = event.key === "ArrowRight" || event.key === "ArrowUp";
          video.currentTime = Math.max(
            0,
            Math.min(duration, time + (forward ? 1 : -1)),
          );
        }}
        className="h-11 min-w-0 flex-1 cursor-pointer appearance-none rounded-lg focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white [&::-webkit-slider-thumb]:size-3.5 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-white [&::-moz-range-thumb]:size-3.5 [&::-moz-range-thumb]:border-0 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:bg-white"
        style={{
          background: `linear-gradient(to right, white ${played}%, #777 ${played}%) center / 100% 4px no-repeat`,
        }}
      />
      <span
        id={clockId}
        role="timer"
        aria-label={label}
        className="ml-2 font-ui text-sm whitespace-nowrap tabular-nums text-white"
      >
        {position} / {total}
      </span>
    </>
  );
}
