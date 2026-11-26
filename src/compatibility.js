import {ALL_UNIT_IDS, BY_ID} from './catalog.js';
import {validateBackup} from './model.js';

export function compatibleCopy(input) {
 const {state}=validateBackup(input,{forImport:true});
 const progress=Object.fromEntries(Object.entries(state.progress).filter(([id])=>ALL_UNIT_IDS.has(id)));
 const favorites=state.favorites.filter(id=>BY_ID.has(id));
 return {backup:{...state,progress,favorites,settings:{theme:state.settings.theme,spoilers:state.settings.spoilers}},
  removed:{progress:Object.keys(state.progress).length-Object.keys(progress).length,
   favorites:state.favorites.length-favorites.length}};
}

