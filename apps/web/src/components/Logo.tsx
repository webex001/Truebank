import { Box, Typography } from "@mui/material";

export function Logo({ inverted = false }: { inverted?: boolean }) {
  return (
    <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
      <Box
        component="svg"
        viewBox="0 0 64 64"
        sx={{ width: 30, height: 30 }}
        aria-hidden
      >
        <rect
          width="64"
          height="64"
          rx="14"
          fill={inverted ? "#FFFFFF" : "#0B3D5C"}
        />
        <path
          d="M18 20h28v7H35.5v19h-7V27H18z"
          fill={inverted ? "#0B3D5C" : "#FFFFFF"}
        />
        <circle cx="46" cy="44" r="5" fill="#2EC4A0" />
      </Box>
      <Typography
        component="span"
        sx={{
          fontWeight: 700,
          fontSize: "1.2rem",
          letterSpacing: "-0.02em",
          color: inverted ? "#fff" : "primary.main",
        }}
      >
        Truebank
      </Typography>
    </Box>
  );
}
