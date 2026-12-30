import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowUpRight, Eye, LoaderCircle, Youtube } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { avatarUrls } from "@/lib/site";
import { compactCount } from "@/lib/creator-feed";
import { getCreatorUploads, type CreatorProfile } from "@/lib/creator.functions";

type Creator = {
  name: string;
  mc: string;
  platform: string;
  url: string;
  channelId: string;
};

export function CreatorCard({
  creator,
  profile,
}: {
  creator: Creator;
  profile: CreatorProfile | null;
}) {
  const [open, setOpen] = useState(false);
  const [imageIndex, setImageIndex] = useState(0);

  const name = creator.name || profile?.handle.replace(/^@/, "").trim() || profile?.name;
  const images = [
    ...(profile?.avatar ? [profile.avatar] : []),
    ...avatarUrls(creator.mc, 128),
  ];

  const fetchUploads = useServerFn(getCreatorUploads);

  const uploads = useQuery({
    queryKey: ["creator-uploads", creator.channelId],
    queryFn: () =>
      fetchUploads({
        data: { channelId: creator.channelId },
      }),
    enabled: open,
    staleTime: 5 * 60 * 1000,
    retry: false,
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          variant="ghost"
          className="group h-auto min-w-0 flex-col gap-0 whitespace-normal rounded-2xl border border-hair/60 bg-ink/60 p-5 text-center transition-all duration-300 hover:-translate-y-1.5 hover:border-crimson/50 hover:bg-ink/80"
        >
          <div className="relative size-20 overflow-hidden rounded-2xl p-[2px]">
            <span
              aria-hidden
              className="absolute -inset-1/2 creator-ring opacity-70 transition-opacity group-hover:opacity-100"
            />
            <img
              src={images[Math.min(imageIndex, images.length - 1)]}
              alt={`${name}'s YouTube channel icon`}
              width={76}
              height={76}
              loading="lazy"
              onError={() =>
                setImageIndex((index) =>
                  Math.min(index + 1, images.length - 1)
                )
              }
              className="relative size-full rounded-[14px] bg-ink object-cover transition-transform duration-300 group-hover:scale-105"
            />
          </div>

          <span className="mt-4 font-semibold text-foreground">{name}</span>

          <span className="mt-1 inline-flex items-center gap-1.5 text-xs text-muted-foreground">
            <Youtube aria-label="YouTube" className="text-crimson" />
            {profile?.followers !== null && profile?.followers !== undefined
              ? `${compactCount(profile.followers)} subscribers`
              : "Subscribers unavailable"}
          </span>

          <span className="mt-3 text-[11px] uppercase tracking-wider text-muted-foreground transition-colors group-hover:text-crimson-glow">
            View more →
          </span>
        </Button>
      </DialogTrigger>

      <DialogContent className="w-[calc(100%-2rem)] max-w-xl gap-0 overflow-hidden rounded-lg border-hair bg-ink p-0">
        <div className="flex items-center justify-between border-b border-hair/60 px-5 py-5 pr-12">
          <div>
            <DialogTitle className="flex items-center gap-2 font-mc text-2xl">
              <Youtube className="size-5 text-crimson" />
              {name}
            </DialogTitle>

            <DialogDescription className="mt-1 text-xs">
              Latest uploads
            </DialogDescription>
          </div>

          <Button
            asChild
            size="sm"
            className="shrink-0 gap-2 bg-crimson text-white hover:bg-crimson/90"
          >

            <a
              href={creator.url}
              target="_blank"
              rel="noreferrer"
            >

              <Youtube className="size-4" />
              Visit {creator.platform} channel
            </a>
          </Button>

        </div>

        <div
          className="max-h-[65vh] overflow-y-auto p-3 no-scrollbar"
          aria-live="polite"
        >
          {uploads.isPending && (
            <div className="flex h-36 items-center justify-center gap-2 text-sm text-muted-foreground">
              <LoaderCircle className="size-4 animate-spin motion-reduce:animate-none" />
              Loading uploads…
            </div>
          )}

          {(uploads.isError || uploads.data?.error) && (
            <div className="py-8 text-center text-sm text-muted-foreground">
              <p>Uploads couldn’t load right now.</p>

              <Button
                variant="outline"
                size="sm"
                className="mt-3"
                onClick={() => void uploads.refetch()}
              >
                Try again
              </Button>
            </div>
          )}

          {uploads.data &&
            !uploads.data.error &&
            uploads.data.videos.length === 0 && (
              <p className="py-8 text-center text-sm text-muted-foreground">
                No uploads yet.
              </p>
            )}

          {uploads.data?.videos.slice(0, 3).map((video) => (
            <div
              key={video.id}
              className="flex min-w-0 items-center gap-3 rounded-md p-2"
            >
              <img
                src={video.thumbnail}
                alt=""
                width={160}
                height={90}
                className="aspect-video w-28 shrink-0 rounded-md bg-hair/30 object-cover sm:w-36"
              />

              <div className="min-w-0 flex-1">
                <h3 className="line-clamp-2 text-sm font-medium leading-snug text-foreground">
                  {video.title}
                </h3>

                <p className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Eye className="size-3" />
                  {video.views === null
                    ? "Views unavailable"
                    : `${compactCount(video.views)} views`}
                </p>
              </div>
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
