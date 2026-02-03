import axios from 'axios';

export async function createScheduledReel(options: {
  igUserId: string;
  accessToken: string;
  videoUrl: string;
  caption: string;
  scheduledTime: string;
}) {
  const { igUserId, accessToken, videoUrl, caption, scheduledTime } = options;
  const scheduledTimestamp = Math.floor(new Date(scheduledTime).getTime() / 1000);

  const createResponse = await axios.post(`https://graph.facebook.com/v18.0/${igUserId}/media`, null, {
    params: {
      media_type: 'REELS',
      video_url: videoUrl,
      caption,
      scheduled_publish_time: scheduledTimestamp,
      access_token: accessToken
    }
  });

  const creationId = createResponse.data.id as string;
  const publishResponse = await axios.post(`https://graph.facebook.com/v18.0/${igUserId}/media_publish`, null, {
    params: {
      creation_id: creationId,
      access_token: accessToken
    }
  });

  return {
    creationId,
    mediaId: publishResponse.data.id as string
  };
}
