import { engine } from '../engine';

/** All file operations go through MediaStore content URIs. No raw filesystem paths are exposed. */
export const openJobFile = async (job) => engine.openFile(job);
export const shareJobFile = async (job) => engine.shareFile(job);
