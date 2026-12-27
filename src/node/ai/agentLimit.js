import fs from 'fs';
import path from 'path';
import { getCountText } from '../../iso/getCountText.js';
import { writeFileSafely } from '../files.js';

/** It is not a part of the history, so deleted pictures are counted too */
const COUNT_FILE = 'agents.json';

/** @param {CITConfig} cfg */
export function checkAgentsAllowed({ name, ai }) {
  if (!ai?.allowAgents) {
    throw new Error(`AI agents can not make images for the collection "${name}". Only the user can turn it on.`);
  }
}

/** @returns {string} in the time zone of the user */
function getToday() {
  let date = new Date();
  return [
    date.getFullYear(),
    date.getMonth() + 1,
    date.getDate(),
  ].map((value) => String(value).padStart(2, '0')).join('-');
}

/** @param {string} folder */
function readCount(folder) {
  let filePath = path.join(folder, COUNT_FILE);
  if (!fs.existsSync(filePath)) {
    return 0;
  }
  let { date, images } = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  return date === getToday() ? images : 0;
}

/**
 * @param {AiConfig} ai
 * @returns {number}
 */
export let getImagesLeft = ({ folder, agentImagesPerDay }) => Math.max(agentImagesPerDay - readCount(folder), 0);

/**
 * Failed pictures are counted too: the service can charge for them, and an agent can repeat a request without end
 * @param {AiConfig} ai
 * @param {number} count
 */
export function countAgentImages(ai, count) {
  let left = getImagesLeft(ai);
  if (count > left) {
    throw new Error(`The limit for AI agents is ${getCountText(ai.agentImagesPerDay, 'image')} per day, ${left ? `only ${left} left` : 'nothing is left'} today. The user can change it in the settings of CIT or make the images in the dashboard.`);
  }
  writeFileSafely(path.join(ai.folder, COUNT_FILE), `${JSON.stringify({
    date: getToday(),
    images: readCount(ai.folder) + count,
  })}\n`);
}
