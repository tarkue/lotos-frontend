"use client";
import { useRef } from "react";
import {
  MediaCaptionsButton,
  MediaControlBar,
  MediaController,
  MediaFullscreenButton,
  MediaMuteButton,
  MediaPlaybackRateButton,
  MediaPlayButton,
  MediaTimeDisplay,
  MediaTimeRange,
  MediaVolumeRange,
} from "media-chrome/react";
import { En } from "media-chrome/dist/lang/en.js";
import { addTranslation, setLanguage } from "media-chrome/dist/utils/i18n.js";

addTranslation("ru", {
  ...En,
  "video player": "Видеоплеер",
  "playback time": "Время воспроизведения",
  play: "Воспроизвести",
  Play: "Воспроизвести",
  pause: "Пауза",
  Pause: "Пауза",
  mute: "Выключить звук",
  Mute: "Выключить звук",
  unmute: "Включить звук",
  Unmute: "Включить звук",
  "enter fullscreen mode": "На весь экран",
  "Enter fullscreen mode": "На весь экран",
  "exit fullscreen mode": "Выйти из полноэкранного режима",
  "Exit fullscreen mode": "Выйти из полноэкранного режима",
  "closed captions": "Субтитры",
  "Enable captions": "Включить субтитры",
  "Disable captions": "Выключить субтитры",
  "Playback rate": "Скорость",
  "Playback rate {playbackRate}": "Скорость воспроизведения {playbackRate}",
  "current playback rate": "Скорость воспроизведения",
  volume: "Громкость",
  seek: "Перемотка",
});
setLanguage("ru");

const control =
  "size-11 shrink-0 rounded-lg focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white";

export default function Player({
  url,
  captions,
  onDecodeError,
  onTrackError,
  onReady,
}: {
  url: string;
  captions?: { url: string; language: string };
  onDecodeError?: () => void;
  onTrackError?: () => void;
  onReady?: () => void;
}) {
  const correctedBoundary = useRef<number | null>(null);
  return (
    <MediaController
      className="@container block w-full rounded-xl bg-black [&:fullscreen>video]:h-[calc(100%-88px)]"
      noAutohide
    >
      <video
        slot="media"
        preload="metadata"
        onError={({ target, currentTarget }) => {
          if (target === currentTarget) onDecodeError?.();
        }}
        ref={(video) => {
          if (!video) return;
          // Short clips can finish loading while the dynamic player is mounting.
          if (video.error) onDecodeError?.();
          else if (video.readyState >= HTMLMediaElement.HAVE_METADATA)
            onReady?.();
        }}
        onLoadedMetadata={onReady}
        onSeeked={({ currentTarget: video }) => {
          // Some Chromium versions retain an expired cue at an exact VTT
          // boundary. Advance one millisecond only if that cue is still active.
          const time = video.currentTime;
          if (correctedBoundary.current === time) return;
          correctedBoundary.current = null;
          if (time + 0.001 >= video.duration) return;
          for (const track of Array.from(video.textTracks)) {
            if (track.mode !== "showing") continue;
            if (
              Array.from(track.activeCues ?? []).some(
                (cue) => cue.endTime === time,
              )
            ) {
              correctedBoundary.current = time;
              video.currentTime = time + 0.001;
              break;
            }
          }
        }}
        src={url}
        playsInline
        className="mb-[88px] aspect-video w-full h-auto [&::cue]:text-[clamp(14px,3cqw,24px)]"
      >
        {captions && (
          <track
            key={captions.url}
            kind="subtitles"
            label="Субтитры"
            srcLang={captions.language}
            src={captions.url}
            onErrorCapture={onTrackError}
          />
        )}
      </video>
      <MediaControlBar className="w-full items-center bg-black px-2">
        <MediaTimeRange className="h-11 min-w-0 flex-1" />
        <MediaTimeDisplay
          showDuration
          className="font-ui text-sm tabular-nums"
        />
      </MediaControlBar>
      <MediaControlBar className="w-full justify-between items-center bg-black px-1 @sm:justify-start @sm:gap-2">
        <MediaPlayButton className={control} />
        <MediaMuteButton className={control} />
        <MediaVolumeRange className="hidden h-11 w-24 @sm:inline-flex" />
        <MediaPlaybackRateButton className={control + " @sm:ml-auto"} />
        {captions && <MediaCaptionsButton className={control} />}
        <MediaFullscreenButton className={control} />
      </MediaControlBar>
    </MediaController>
  );
}
