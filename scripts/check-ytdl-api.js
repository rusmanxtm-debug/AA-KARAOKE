
const youtubedl = require('youtube-dl-exec');
console.log("youtubedl keys:", Object.keys(youtubedl));
console.log("youtubedl.create:", typeof youtubedl.create);
if (youtubedl.create) {
    const ytdl = youtubedl.create('C:/test/path/yt-dlp.exe');
    console.log("ytdl keys:", Object.keys(ytdl));
    console.log("ytdl.exec:", typeof ytdl.exec);
}
