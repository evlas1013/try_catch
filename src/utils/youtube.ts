const YOUTUBE_ID_REGEX = /^[a-zA-Z0-9_-]{11}$/;

export interface YoutubeChannelVideo {
  id: string;
  title: string;
  thumbnailUrl: string;
  publishedAt: string;
}

export function extractYoutubeId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  if (YOUTUBE_ID_REGEX.test(trimmed)) {
    return trimmed;
  }

  try {
    const url = new URL(trimmed.startsWith('http') ? trimmed : `https://${trimmed}`);
    const host = url.hostname.replace(/^www\./, '');

    if (host === 'youtu.be') {
      const id = url.pathname.split('/').filter(Boolean)[0];
      return id && YOUTUBE_ID_REGEX.test(id) ? id : null;
    }

    if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtube-nocookie.com') {
      const vParam = url.searchParams.get('v');
      if (vParam && YOUTUBE_ID_REGEX.test(vParam)) {
        return vParam;
      }

      const parts = url.pathname.split('/').filter(Boolean);
      if (parts[0] === 'embed' || parts[0] === 'shorts' || parts[0] === 'live') {
        const id = parts[1];
        return id && YOUTUBE_ID_REGEX.test(id) ? id : null;
      }
    }
  } catch {
    return null;
  }

  return null;
}

export async function fetchMyChannelVideos(accessToken: string): Promise<{
  channelTitle: string | null;
  videos: YoutubeChannelVideo[];
}> {
  const channelsRes = await fetch(
    'https://www.googleapis.com/youtube/v3/channels?part=contentDetails,snippet&mine=true',
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    },
  );

  if (!channelsRes.ok) {
    const errBody = await channelsRes.json().catch(() => null);
    const reason = errBody?.error?.message || `YouTube API error (${channelsRes.status})`;
    throw new Error(reason);
  }

  const channelsData = await channelsRes.json();
  const channel = channelsData.items?.[0];
  const uploadsPlaylistId = channel?.contentDetails?.relatedPlaylists?.uploads as
    | string
    | undefined;
  const channelTitle = (channel?.snippet?.title as string | undefined) ?? null;

  if (!uploadsPlaylistId) {
    return { channelTitle, videos: [] };
  }

  const itemsRes = await fetch(
    `https://www.googleapis.com/youtube/v3/playlistItems?part=snippet&maxResults=12&playlistId=${encodeURIComponent(
      uploadsPlaylistId,
    )}`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    },
  );

  if (!itemsRes.ok) {
    throw new Error(`Could not load channel videos (${itemsRes.status}).`);
  }

  const itemsData = await itemsRes.json();
  const videos: YoutubeChannelVideo[] = [];

  for (const item of itemsData.items ?? []) {
    const snippet = item?.snippet;
    const videoId = snippet?.resourceId?.videoId as string | undefined;
    if (!videoId || !YOUTUBE_ID_REGEX.test(videoId)) continue;

    const thumb =
      snippet?.thumbnails?.medium?.url ??
      snippet?.thumbnails?.default?.url ??
      `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;

    videos.push({
      id: videoId,
      title: (snippet?.title as string | undefined) ?? 'Untitled Video',
      thumbnailUrl: thumb,
      publishedAt: (snippet?.publishedAt as string | undefined) ?? '',
    });
  }

  return { channelTitle, videos };
}
