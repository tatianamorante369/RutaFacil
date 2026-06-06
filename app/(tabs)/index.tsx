import * as Location from "expo-location";
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  writeBatch,
} from "firebase/firestore";
import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Keyboard,
  Linking,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import MapView, { Marker, PROVIDER_GOOGLE } from "react-native-maps";
import { db } from "../../firebaseConfig";

export default function HomeScreen() {
  const [location, setLocation] = useState<any>(null);
  const [pedidos, setPedidos] = useState<any[]>([]);
  const [pedidosOptimizados, setPedidosOptimizados] = useState<any[]>([]);
  const [direccionManual, setDireccionManual] = useState("");
  const [loading, setLoading] = useState(false);
  const mapRef = useRef<MapView>(null);

  // 1. CARGA INICIAL: GPS Y FIREBASE
  useEffect(() => {
    (async () => {
      let { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        Alert.alert(
          "Permiso denegado",
          "Se requiere GPS para el funcionamiento de la ruta.",
        );
        return;
      }
      let currentLocation = await Location.getCurrentPositionAsync({});
      setLocation(currentLocation);
    })();

    const q = query(collection(db, "pedidos"), orderBy("fecha", "desc"));
    const unsubscribe = onSnapshot(q, (querySnapshot) => {
      const docs: any[] = [];
      querySnapshot.forEach((doc) => {
        docs.push({ ...doc.data(), id: doc.id });
      });
      setPedidos(docs);
    });
    return () => unsubscribe();
  }, []);

  // 2. ANIMACIÓN DEL MAPA
  const irAUbicacion = (lat: number, lon: number) => {
    mapRef.current?.animateToRegion(
      {
        latitude: lat,
        longitude: lon,
        latitudeDelta: 0.005,
        longitudeDelta: 0.005,
      },
      1000,
    );
  };

  // 3. LÓGICA DE RUTA EFICIENTE
  const optimizarRutaLocal = () => {
    if (pedidos.length < 1 || !location) {
      Alert.alert(
        "Atención",
        "No hay pedidos pendientes o el GPS está desactivado.",
      );
      return;
    }
    let puntosRestantes = [...pedidos];
    let rutaOrdenada: any[] = [];
    let puntoActual = {
      lat: location.coords.latitude,
      lon: location.coords.longitude,
    };

    while (puntosRestantes.length > 0) {
      let masCercanoIdx = 0;
      let distanciaMinima = Infinity;
      puntosRestantes.forEach((p, index) => {
        let d = Math.sqrt(
          Math.pow(p.latitud - puntoActual.lat, 2) +
            Math.pow(p.longitud - puntoActual.lon, 2),
        );
        if (d < distanciaMinima) {
          distanciaMinima = d;
          masCercanoIdx = index;
        }
      });
      let seleccionado = puntosRestantes.splice(masCercanoIdx, 1)[0];
      rutaOrdenada.push(seleccionado);
      puntoActual = { lat: seleccionado.latitud, lon: seleccionado.longitud };
    }
    setPedidosOptimizados(rutaOrdenada);
  };

  const restablecerLista = () => setPedidosOptimizados([]);

  // 4. LIMPIAR HISTORIAL COMPLETO
  const limpiarHistorial = () => {
    if (pedidos.length === 0) return;

    Alert.alert(
      "Borrar Todo",
      "¿Deseas eliminar permanentemente todos los registros del historial?",
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Sí, Limpiar",
          style: "destructive",
          onPress: async () => {
            try {
              const querySnapshot = await getDocs(collection(db, "pedidos"));
              const batch = writeBatch(db);
              querySnapshot.forEach((documento) => {
                batch.delete(doc(db, "pedidos", documento.id));
              });
              await batch.commit();
              setPedidosOptimizados([]);
              Alert.alert("Completado", "El historial ha sido vaciado.");
            } catch (error) {
              Alert.alert("Error", "No se pudo conectar con la base de datos.");
            }
          },
        },
      ],
    );
  };

  // 5. NAVEGACIÓN EXTERNA (GOOGLE MAPS)
  const abrirGoogleMaps = () => {
    const listaAUsar =
      pedidosOptimizados.length > 0 ? pedidosOptimizados : pedidos;
    if (listaAUsar.length === 0 || !location) return;

    const origen = `${location.coords.latitude},${location.coords.longitude}`;
    const destino = `${listaAUsar[listaAUsar.length - 1].latitud},${listaAUsar[listaAUsar.length - 1].longitud}`;
    const waypoints =
      listaAUsar.length > 1
        ? listaAUsar
            .slice(0, -1)
            .map((p) => `${p.latitud},${p.longitud}`)
            .join("|")
        : "";

    const url = `https://www.google.com/maps/dir/?api=1&origin=${origen}&destination=${destino}&waypoints=${waypoints}&travelmode=driving`;
    Linking.openURL(url);
  };

  // 6. REGISTRO DE NUEVA DIRECCIÓN
  const guardarManual = async () => {
    if (direccionManual.length < 5) return;
    setLoading(true);
    try {
      const res = await Location.geocodeAsync(direccionManual);
      if (res.length > 0) {
        await addDoc(collection(db, "pedidos"), {
          direccion: direccionManual,
          latitud: res[0].latitude,
          longitud: res[0].longitude,
          fecha: new Date().toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          }),
        });
        setDireccionManual("");
        Keyboard.dismiss();
      }
    } catch (e) {
      Alert.alert(
        "Ubicación no válida",
        "Intenta escribir la dirección de forma más específica.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />

      <View style={styles.header}>
        <Text style={styles.headerTitle}>RUTA FÁCIL</Text>
        <Text style={styles.headerSubtitle}>TU CAMINO, SIMPLIFICADO</Text>
      </View>

      <View style={styles.searchContainer}>
        <TextInput
          style={styles.input}
          placeholder="Dirección (Ej: Calle 10 #5-20)"
          placeholderTextColor="#999"
          value={direccionManual}
          onChangeText={setDireccionManual}
        />
        <TouchableOpacity
          style={styles.addButton}
          onPress={guardarManual}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="#FFF" />
          ) : (
            <Text style={styles.addButtonText}>+</Text>
          )}
        </TouchableOpacity>
      </View>

      <View style={styles.mapWrapper}>
        {location ? (
          <MapView
            ref={mapRef}
            provider={PROVIDER_GOOGLE}
            style={styles.map}
            initialRegion={{
              latitude: location.coords.latitude,
              longitude: location.coords.longitude,
              latitudeDelta: 0.02,
              longitudeDelta: 0.02,
            }}
          >
            {pedidos.map((p) => (
              <Marker
                key={p.id}
                coordinate={{ latitude: p.latitud, longitude: p.longitud }}
                pinColor="#E67E22"
                title={p.direccion}
              />
            ))}
            <Marker
              coordinate={{
                latitude: location.coords.latitude,
                longitude: location.coords.longitude,
              }}
              pinColor="blue"
              title="Tu posición"
            />
          </MapView>
        ) : (
          <View style={styles.loadingMap}>
            <ActivityIndicator size="large" color="#E67E22" />
          </View>
        )}
      </View>

      <View style={styles.actionRow}>
        {pedidosOptimizados.length > 0 ? (
          <TouchableOpacity
            style={[styles.optBtn, { backgroundColor: "#7F8C8D" }]}
            onPress={restablecerLista}
          >
            <Text style={styles.actionBtnText}>↩ REINICIAR</Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity style={styles.optBtn} onPress={optimizarRutaLocal}>
            <Text style={styles.actionBtnText}>🔄 OPTIMIZAR</Text>
          </TouchableOpacity>
        )}

        <TouchableOpacity style={styles.mapsBtn} onPress={abrirGoogleMaps}>
          <Text style={styles.actionBtnText}>📍 NAVEGAR</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.listContainer}>
        <View style={styles.listHeader}>
          <Text style={styles.sectionTitle}>
            {pedidosOptimizados.length > 0
              ? "ORDEN DE ENTREGA RECOMENDADO"
              : "PEDIDOS REGISTRADOS"}
          </Text>
          <TouchableOpacity onPress={limpiarHistorial}>
            <Text style={styles.clearText}>ELIMINAR HISTORIAL</Text>
          </TouchableOpacity>
        </View>

        <FlatList
          data={pedidosOptimizados.length > 0 ? pedidosOptimizados : pedidos}
          keyExtractor={(item) => item.id}
          renderItem={({ item, index }) => (
            <TouchableOpacity
              style={styles.orderCard}
              onPress={() => irAUbicacion(item.latitud, item.longitud)}
              activeOpacity={0.7}
            >
              <View style={styles.indexBadge}>
                <Text style={styles.indexText}>{index + 1}</Text>
              </View>
              <View style={styles.cardContent}>
                <Text style={styles.addressText}>{item.direccion}</Text>
                <Text style={styles.dateText}>{item.fecha}</Text>
              </View>
              <TouchableOpacity
                onPress={async () =>
                  await deleteDoc(doc(db, "pedidos", item.id))
                }
              >
                <Text style={styles.deleteBtnText}>✕</Text>
              </TouchableOpacity>
            </TouchableOpacity>
          )}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F4F6F7" },
  header: {
    backgroundColor: "#E67E22",
    paddingTop: 60,
    paddingBottom: 35,
    alignItems: "center",
    borderBottomLeftRadius: 40,
    borderBottomRightRadius: 40,
    elevation: 10,
  },
  headerTitle: {
    color: "#FFF",
    fontSize: 26,
    fontWeight: "900",
    letterSpacing: 2,
  },
  headerSubtitle: {
    color: "#FFE0B2",
    fontSize: 10,
    letterSpacing: 1,
    marginTop: 4,
    fontWeight: "bold",
  },
  searchContainer: {
    flexDirection: "row",
    paddingHorizontal: 20,
    marginTop: -30,
    zIndex: 10,
  },
  input: {
    flex: 1,
    backgroundColor: "#FFF",
    height: 60,
    borderRadius: 20,
    paddingHorizontal: 20,
    elevation: 8,
    fontSize: 14,
  },
  addButton: {
    backgroundColor: "#1B2631",
    width: 60,
    height: 60,
    borderRadius: 20,
    marginLeft: 10,
    justifyContent: "center",
    alignItems: "center",
    elevation: 8,
  },
  addButtonText: { color: "#FFF", fontSize: 30, fontWeight: "bold" },
  mapWrapper: {
    height: "22%",
    margin: 20,
    borderRadius: 30,
    overflow: "hidden",
    elevation: 10,
    borderWidth: 4,
    borderColor: "#FFF",
  },
  map: { flex: 1 },
  loadingMap: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#EEE",
  },
  actionRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    marginBottom: 15,
  },
  optBtn: {
    backgroundColor: "#2E86C1",
    flex: 0.48,
    paddingVertical: 15,
    borderRadius: 18,
    alignItems: "center",
    elevation: 5,
  },
  mapsBtn: {
    backgroundColor: "#28B463",
    flex: 0.48,
    paddingVertical: 15,
    borderRadius: 18,
    alignItems: "center",
    elevation: 5,
  },
  actionBtnText: { color: "#FFF", fontWeight: "bold", fontSize: 12 },
  listContainer: { flex: 1, paddingHorizontal: 25 },
  listHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 15,
  },
  sectionTitle: { fontSize: 10, fontWeight: "bold", color: "#ABB2B9" },
  clearText: { fontSize: 10, color: "#C0392B", fontWeight: "bold" },
  orderCard: {
    backgroundColor: "#FFF",
    padding: 18,
    borderRadius: 25,
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
    elevation: 3,
  },
  indexBadge: {
    backgroundColor: "#E67E22",
    width: 34,
    height: 34,
    borderRadius: 17,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 15,
  },
  indexText: { color: "#FFF", fontWeight: "bold" },
  cardContent: { flex: 1 },
  addressText: { fontSize: 14, fontWeight: "bold", color: "#2E4053" },
  dateText: { fontSize: 10, color: "#AEB6BF", marginTop: 2 },
  deleteBtnText: {
    color: "#C0392B",
    fontSize: 18,
    fontWeight: "bold",
    paddingHorizontal: 10,
  },
});
