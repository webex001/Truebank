import { Box, type BoxProps } from "@mui/material";

/** Content for screen readers only (e.g. a data table behind a chart). */
export function VisuallyHidden(props: BoxProps) {
  return (
    <Box
      {...props}
      sx={{
        position: "absolute",
        // Strings, not numbers: in sx, `width: 1` means 100%, not 1px.
        width: "1px",
        height: "1px",
        p: 0,
        m: "-1px",
        overflow: "hidden",
        clip: "rect(0 0 0 0)",
        whiteSpace: "nowrap",
        border: 0,
      }}
    />
  );
}
