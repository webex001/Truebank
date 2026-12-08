import BoltOutlinedIcon from "@mui/icons-material/BoltOutlined";
import CategoryOutlinedIcon from "@mui/icons-material/CategoryOutlined";
import DirectionsBusOutlinedIcon from "@mui/icons-material/DirectionsBusOutlined";
import LocalGroceryStoreOutlinedIcon from "@mui/icons-material/LocalGroceryStoreOutlined";
import MovieOutlinedIcon from "@mui/icons-material/MovieOutlined";
import PaymentsOutlinedIcon from "@mui/icons-material/PaymentsOutlined";
import RestaurantOutlinedIcon from "@mui/icons-material/RestaurantOutlined";
import ShoppingBagOutlinedIcon from "@mui/icons-material/ShoppingBagOutlined";
import SwapHorizOutlinedIcon from "@mui/icons-material/SwapHorizOutlined";
import WorkOutlineOutlinedIcon from "@mui/icons-material/WorkOutlineOutlined";
import { Avatar } from "@mui/material";
import type { SvgIconComponent } from "@mui/icons-material";
import type { Category } from "../api/types";

/** One colour and icon per category, shared by the chart and the transaction list. */
export const CATEGORY_META: Record<
  Category,
  { color: string; Icon: SvgIconComponent }
> = {
  GROCERIES: { color: "#1F7A5C", Icon: LocalGroceryStoreOutlinedIcon },
  EATING_OUT: { color: "#C2571A", Icon: RestaurantOutlinedIcon },
  TRANSPORT: { color: "#2F5FB3", Icon: DirectionsBusOutlinedIcon },
  BILLS: { color: "#6B4FB3", Icon: BoltOutlinedIcon },
  SHOPPING: { color: "#B3366B", Icon: ShoppingBagOutlinedIcon },
  ENTERTAINMENT: { color: "#8A6A00", Icon: MovieOutlinedIcon },
  INCOME: { color: "#0B7A43", Icon: WorkOutlineOutlinedIcon },
  TRANSFERS: { color: "#3D5A73", Icon: SwapHorizOutlinedIcon },
  LOANS: { color: "#0B3D5C", Icon: PaymentsOutlinedIcon },
  OTHER: { color: "#5F6B76", Icon: CategoryOutlinedIcon },
};

export function CategoryAvatar({
  category,
  size = 36,
}: {
  category: Category;
  size?: number;
}) {
  const { color, Icon } = CATEGORY_META[category];
  return (
    <Avatar
      aria-hidden
      sx={{ width: size, height: size, bgcolor: `${color}1A`, color }}
    >
      <Icon fontSize="small" />
    </Avatar>
  );
}
