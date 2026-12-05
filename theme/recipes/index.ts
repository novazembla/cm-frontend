import { accordionSlotRecipe } from "./accordion";
import { buttonRecipe } from "./button";
import { checkboxSlotRecipe } from "./checkbox";
import { collapsibleSlotRecipe } from "./collapsible";
import { comboboxSlotRecipe } from "./combobox";
import { datePickerSlotRecipe } from "./date-picker";
import { dialogSlotRecipe } from "./dialog";
import { drawerSlotRecipe } from "./drawer";
import { fieldSlotRecipe } from "./field";
import { inputRecipe } from "./input";
import { linkRecipe } from "./link";
import { radioGroupSlotRecipe } from "./radio-group";
import { switchSlotRecipe } from "./switch";
import { tableSlotRecipe } from "./table";
import { textareaRecipe } from "./textarea";

export const recipes = {
  button: buttonRecipe,
  input: inputRecipe,
  link: linkRecipe,
  textarea: textareaRecipe,
};

export const slotRecipes = {
  accordion: accordionSlotRecipe,
  checkbox: checkboxSlotRecipe,
  collapsible: collapsibleSlotRecipe,
  combobox: comboboxSlotRecipe,
  datePicker: datePickerSlotRecipe,
  dialog: dialogSlotRecipe,
  drawer: drawerSlotRecipe,
  field: fieldSlotRecipe,
  radioGroup: radioGroupSlotRecipe,
  switch: switchSlotRecipe,
  table: tableSlotRecipe,
};
