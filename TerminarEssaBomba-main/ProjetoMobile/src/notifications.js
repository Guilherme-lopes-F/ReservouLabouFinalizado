import { Platform } from "react-native";
import * as Notifications from "expo-notifications";

export async function sendLocalNotification(title, body) {
  if (Platform.OS === "web") return false;

  try {
    let permission = await Notifications.getPermissionsAsync();
    if (!permission.granted) {
      if (!permission.canAskAgain) return false;
      permission = await Notifications.requestPermissionsAsync();
    }
    if (!permission.granted) return false;

    if (Platform.OS === "android") {
      await Notifications.setNotificationChannelAsync("reservas", {
        name: "Reservas",
        importance: Notifications.AndroidImportance.HIGH,
      });
    }

    await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body,
        sound: true,
        ...(Platform.OS === "android" ? { channelId: "reservas" } : {}),
      },
      trigger: null,
    });
    return true;
  } catch {
    return false;
  }
}
