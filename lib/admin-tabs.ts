export type AdminTabKey = "catalog" | "studio" | "approval" | "camera" | "company";

/** Sections of the admin desk, in the order they appear on screen. */
export const ADMIN_TABS: {
  key: AdminTabKey;
  label: string;
  hint: string;
}[] = [
  {
    key: "catalog",
    label: "SKU catalog",
    hint: "Every product the line knows, the lot it belongs to and the lane it routes to.",
  },
  {
    key: "studio",
    label: "Product studio",
    hint: "Turn one photo into a set of angle views, and pin a scanned barcode to the product.",
  },
  {
    key: "approval",
    label: "Product approval",
    hint: "Upload the reference photo each product is checked against on the belt.",
  },
  {
    key: "camera",
    label: "IP camera",
    hint: "Point the console at a network camera on the belt — its address, port and stream path.",
  },
  {
    key: "company",
    label: "Company details",
    hint: "The letterhead — name, address, tax number and logo — printed on every slip.",
  },
];
