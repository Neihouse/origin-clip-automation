import axios from 'axios';

export type TwitchClip = {
  id: string;
  url: string;
  title: string;
  view_count: number;
  created_at: string;
  thumbnail_url: string;
  duration: number;
};

export async function getAppToken(clientId: string, clientSecret: string) {
  const params = new URLSearchParams({
    client_id: clientId,
    client_secret: clientSecret,
    grant_type: 'client_credentials'
  });
  const response = await axios.post('https://id.twitch.tv/oauth2/token', params);
  return response.data.access_token as string;
}

export async function fetchClips(options: {
  broadcasterId: string;
  clientId: string;
  accessToken: string;
  startedAt: string;
  endedAt: string;
}) {
  const clips: TwitchClip[] = [];
  let cursor: string | undefined;
  do {
    const params = new URLSearchParams({
      broadcaster_id: options.broadcasterId,
      first: '100',
      started_at: options.startedAt,
      ended_at: options.endedAt
    });
    if (cursor) {
      params.set('after', cursor);
    }

    const response = await axios.get(`https://api.twitch.tv/helix/clips?${params.toString()}`, {
      headers: {
        'Client-Id': options.clientId,
        Authorization: `Bearer ${options.accessToken}`
      }
    });

    const data = response.data;
    if (Array.isArray(data.data)) {
      clips.push(...(data.data as TwitchClip[]));
    }
    cursor = data.pagination?.cursor;
  } while (cursor);

  return clips;
}
