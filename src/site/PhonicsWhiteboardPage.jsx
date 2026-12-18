import ToolPage from './ToolPage.jsx';
import WhiteboardDemo from './demos/WhiteboardDemo.jsx';
import { toolById } from './tools.js';

export default function PhonicsWhiteboardPage() {
  return <ToolPage tool={toolById('phonics-whiteboard')}><WhiteboardDemo /></ToolPage>;
}
