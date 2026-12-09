// Seasonal light for Kukade Residency, Ahilyanagar. Hex strings only.
// Summer is the hot dry blue of the current day sky. Monsoon flattens the sun
// under cloud and deepens the lawn. Winter is a clear, softer blue with the
// lawn green already used on the site.
export const palette = {
  summer: { sky: '#3d8fd4', sun: '#ffe2a8', ground: '#8b8a46' },
  monsoon: { sky: '#7f93a3', sun: '#e4e0d4', ground: '#3e6b32' },
  winter: { sky: '#6aa4d8', sun: '#fff4dc', ground: '#5d7d3a' },
};

// Sun tint for each season. Summer is warm, monsoon is greyed by cloud, winter is pale.
export const sunTint = {
  summer: palette.summer.sun,
  monsoon: palette.monsoon.sun,
  winter: palette.winter.sun,
};
