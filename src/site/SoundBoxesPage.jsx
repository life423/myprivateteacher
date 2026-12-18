import ToolPage from './ToolPage.jsx';
import SoundBoxesDemo from './demos/SoundBoxesDemo.jsx';
import { toolById } from './tools.js';

export default function SoundBoxesPage() {
  return <ToolPage tool={toolById('sound-boxes')}><SoundBoxesDemo /></ToolPage>;
}
