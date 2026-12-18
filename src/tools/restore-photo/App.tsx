import meta, { MODEL } from './meta';
import { UpscaleTool, type UpscaleConfig } from '../upscale-image/App';

const CONFIG: UpscaleConfig = {
  models: [{ key: 'realworld', model: MODEL, blurb: '' }],
  scale: 4,
  maxSide: 768,
  hint: 'Old scans, blurry phone photos and heavily compressed JPEGs work best.',
  resultLabel: 'Restored',
  suffix: '4x',
  gpu: meta.gpu,
  keepSize: false,
};

export default function App() {
  return <UpscaleTool config={CONFIG} />;
}
