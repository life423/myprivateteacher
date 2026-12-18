import ToolPage from './ToolPage.jsx';
import LetterTilesDemo from './demos/LetterTilesDemo.jsx';
import { toolById } from './tools.js';

export default function LetterTilesPage() {
  return <ToolPage tool={toolById('letter-tiles')}><LetterTilesDemo /></ToolPage>;
}
