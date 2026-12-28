const JIANGUOYUN_URL = "https://dav.jianguoyun.com/dav/";
const DAV_FILE_PREFIX = "dav:";
const isDavFile = (id) => !!id && id.startsWith(DAV_FILE_PREFIX);
const isGoogleDriveFile = (id) => !!id && !id.startsWith(DAV_FILE_PREFIX);
export {
  JIANGUOYUN_URL as J,
  isDavFile as a,
  isGoogleDriveFile as i
};
