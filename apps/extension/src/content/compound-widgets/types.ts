export type CompoundWidgetKind = "range_slider" | "autocomplete" | "date_picker";

export type DatePickerInputType = "date" | "datetime-local" | "month";

export type CompoundWidgetBase = {
  readonly element: Element;
  readonly widgetKind: CompoundWidgetKind;
  readonly id?: string;
  readonly label?: string;
};

export type RangeSliderWidget = CompoundWidgetBase & {
  readonly widgetKind: "range_slider";
  readonly min: number;
  readonly max: number;
  readonly current: number;
  readonly step?: number;
  readonly pairedControlId?: string;
  readonly minControl?: Element;
  readonly maxControl?: Element;
  readonly dualThumb?: boolean;
};

export type AutocompleteWidget = CompoundWidgetBase & {
  readonly widgetKind: "autocomplete";
  readonly expanded: boolean;
  readonly hasListbox: boolean;
  readonly optionCount: number;
  readonly listboxId?: string;
  readonly listboxElement?: Element;
  readonly activeOptionId?: string;
};

export type DatePickerWidget = CompoundWidgetBase & {
  readonly widgetKind: "date_picker";
  readonly inputType?: DatePickerInputType;
  readonly min?: string;
  readonly max?: string;
  readonly current?: string;
  readonly open: boolean;
  readonly calendarElement?: Element;
  readonly hasMonthYearNav?: boolean;
};

export type DetectedCompoundWidget =
  | RangeSliderWidget
  | AutocompleteWidget
  | DatePickerWidget;

export type CompoundWidgetRootOrElements =
  | Document
  | Element
  | ShadowRoot
  | readonly Element[];
