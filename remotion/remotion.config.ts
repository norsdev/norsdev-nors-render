// NORS Shorts renderer config. WebGL (light leaks) needs the ANGLE renderer in headless Chrome.
import {Config} from '@remotion/cli/config';

Config.setChromiumOpenGlRenderer('angle');
Config.setVideoImageFormat('jpeg');
Config.setJpegQuality(92);
Config.setCodec('h264');
Config.setCrf(17);
Config.setPixelFormat('yuv420p');
Config.setAudioCodec('aac');
Config.setAudioBitrate('192k');
Config.setOverwriteOutput(true);
