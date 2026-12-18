import ToolPage from './ToolPage.jsx';
import MouthDemo from './demos/MouthDemo.jsx';
import { toolById } from './tools.js';

export default function MouthPicturesPage() {
  return <ToolPage tool={toolById('mouth-pictures')}><MouthDemo /></ToolPage>;
}
