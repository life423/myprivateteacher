import { defaultPictureCrop, picturePlacement } from '../objects/picturePlacement.js';
import { libraryFaceCrop, placeAsCrops } from './libraryCatalog.js';

// Put a library card on the board from anywhere in the dock (This lesson, search, a tile's card),
// as the mouth, the diagram, both or the whole card. Each part finds its own free spot.
export async function placeLibraryCard({ card, placeAs, pictures = [], addFromLibrary, place, stageApi }) {
  if (!card || !place) return { error: 'This card could not be added.' };
  let picture = pictures.find((item) => item.library === card.id);
  if (!picture) {
    const result = await addFromLibrary?.(card);
    if (result?.error || !result?.id) return { error: result?.error || 'That card could not be added. Please try again.' };
    picture = { ...card, ...result, library: card.id };
  }
  const chosen = placeAs ? placeAsCrops(card, placeAs) : [];
  return placeCrops(picture, chosen.length ? chosen : [libraryFaceCrop(card) || defaultPictureCrop(card)], { place, stageApi });
}

// A picture already in this lesson (an upload) goes on the board whole.
export const placeSessionPicture = ({ picture, place, stageApi }) => picture && place
  ? placeCrops(picture, [defaultPictureCrop(picture)], { place, stageApi })
  : { error: 'This picture could not be added.' };

function placeCrops(picture, crops, { place, stageApi }) {
  const placed = [];
  for (const crop of crops) {
    const stage = stageApi?.current;
    const centre = stage?.centre?.(), bounds = stage?.bounds?.();
    const placement = picturePlacement(picture, centre, { bounds, crop });
    if (!placement) break;
    const id = place({ ...placement, automatic: true, centre, bounds });
    const status = stage?.placementStatus?.();
    if (!id) return { placed, error: status?.error || 'This picture could not be added to the board. Please try again.' };
    stage?.reportPlacement?.(status);
    placed.push(id);
  }
  if (placed.length) stageApi?.current?.selectPiece?.(placed[placed.length - 1]);
  return { placed };
}
