import React from "react";
import { Image, View } from "react-native";

const logo = require("../../assets/logo.png");

export default function BrandLogo({ placement = "left" }) {
  const centered = placement === "center";
  return (
    <View style={{ width: centered ? 88 : 38, height: centered ? 88 : 38, justifyContent: "center", alignItems: centered ? "center" : "flex-start" }}>
      <Image
        source={logo}
        accessibilityLabel="Logo ReservouLabou"
        resizeMode="contain"
        style={{ width: "100%", height: "100%" }}
      />
    </View>
  );
}
