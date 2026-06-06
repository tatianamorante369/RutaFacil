import React from 'react';
import { Tabs } from 'expo-router';

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        // Oculta la barra de pestañas inferior por completo
        tabBarStyle: { display: 'none' }, 
      }}>
      <Tabs.Screen name="index" />
      {/* href: null elimina el botón de la navegación aunque el archivo exista */}
      <Tabs.Screen name="explore" options={{ href: null }} />
    </Tabs>
  );
}