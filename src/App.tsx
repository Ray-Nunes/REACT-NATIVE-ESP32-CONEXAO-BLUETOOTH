import React, { JSX, useEffect, useState } from 'react';
import {
  SafeAreaView,
  StyleSheet,
  Text,
  TouchableOpacity,
  PermissionsAndroid,
  Platform,
} from 'react-native';

import { BleManager, Device } from 'react-native-ble-plx';
import { Buffer } from 'buffer';

/* =========================
   UUIDs BLE (DEVEM SER IGUAIS NO ESP32)
========================= */
const SERVICE_UUID = '12345678-1234-1234-1234-1234567890ab'; // identificador de cada serviço (serviço para ligar leds, para motores...)
const CHARACTERISTIC_UUID = 'abcd1234-1234-1234-1234-abcdef123456'; // serve para diferenciar os tipos de comandos

/* =========================
   BLE MANAGER
========================= */
const bleManager = new BleManager(); //estou criando um controlador global, uma instancia da clase 

export default function App(): JSX.Element { // funçao princial que obrigatoriamente retorna um JSX para ser renderizado na tela.
  const [ledLigado, setLedLigado] = useState<boolean>(false); // estado do led ON/OFF, "<boolean>"ganrante que seja armazenado somente true ou false.
  const [deviceConectado, setDeviceConectado] = useState<Device | null>(null); // estado para informar se o dispositivo BLE foi conectado(Device) ou erro(null) - Device é um tipo fornecido pela biblioteca e ele retorna as propriedades de conexao.
  const [status, setStatus] = useState<string>('Desconectado');

  /* =========================
     PERMISSÕES ANDROID
  ========================= */
  async function pedirPermissoesBluetooth(): Promise<void> { // funcao asicrona para pedir permisao de acesso a conexao de bliuetooth. essa funcao nao retorna valor
    if (Platform.OS === 'android') {
      await PermissionsAndroid.requestMultiple([
        PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
        PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
        PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
      ]);
    }
  }

  useEffect(() => { // sera usado para que ao iniciar o app seja feito algo, ao fechar o app seja feito outra coisa. ciclo de vida do app, execulta tarefas externas.
    pedirPermissoesBluetooth();

    return () => { //executa quando o app é fechado.
      bleManager.destroy();
    };
  }, []); // esse cara determina quando o huck useEffect vai ser executado, se estiver vazio so executa uma vez, mas se tiver parametros a cada mudança de estado da variavel o useEffect vai ser executado.

  /* =========================
     SCAN E CONEXÃO BLE
  ========================= */
  function procurarESP32(): void {
    setStatus('Procurando ESP32...');

    bleManager.startDeviceScan(null, null, (error, device) => { // inicia a busca de dispositivos bluetooth por perto. o primeiro null(lista de UUIDs de serviços) segundo null(opções de scan), uma arrow function que é cahamada toda vez que algo acintece no scan. o error vai retornar algum erro e o device vai retornar as credenciais do dispositivo.
      if (error) {
        console.log('Erro no scan:', error);
        setStatus('Erro no scan');
        return;
      }

      if (device && device.name === 'ESP32_LED') { // compara se é realmente o esp esta conectado. 
        bleManager.stopDeviceScan(); // se for verdade ele para de procurar o scan
        setStatus('Conectando...'); // atualiza o status de conexao

        device
          .connect() // Tenta conectar fisicamente ao dispositivo BLE - Retorna uma Promise<Device> - Se der certo → vai para o próximo .then - Se der erro → pula direto para o .catch
          .then((d: Device) => d.discoverAllServicesAndCharacteristics()) // Características (onde você lê/escreve dados)
          .then((d: Device) => { // d: Device o "d" guardou as propriedades de device.
            setDeviceConectado(d); // Guarda o dispositivo no estado
            setStatus('Conectado ao ESP32');
            console.log('Conectado com sucesso');
          })
          .catch((err: unknown) => { // pega qualquer erro que acontecer
            console.log('Erro ao conectar:', err);
            setStatus('Falha na conexão');
          });
      }
    });
  }

  /* =========================
     ENVIO DE COMANDO BLE
  ========================= */
  async function enviarComando(valor: string): Promise<void> {
    if (!deviceConectado) {
      console.log('ESP32 não conectado');
      return;
    }

    try { // Tente executar isso
      const valorBase64 = Buffer.from(valor).toString('base64'); // linha pra converter o valoe que sera enviado para o esp em base64. (buffer) = classe utilizada para manipular dados binarios. (from) = converte o texto de valor em binario. (toString('base64')) = converte os bytes para Base64. É necessario converter para para base64 pq é uma forma mais segura de enviar dados binarios como texto.

      await deviceConectado.writeCharacteristicWithResponseForService( // Escreva na characteristic X dentro do service Y e espere confirmação. (await) = Espere essa operação terminar antes de continuar. (deviceConectado) = é o valor do device/dispositivo salvo no estado. (ultimo) = Escreva na characteristic X dentro do service Y e espere confirmação.
        SERVICE_UUID, // Identifica o serviço BLE.
        CHARACTERISTIC_UUID, // Identifica onde exatamente escrever.
        valorBase64 // O comando já convertido.
      );
      
      console.log('Comando enviado:', valor);
    } catch (error) { // se der erro execute isso 
      console.log('Erro ao enviar comando:', error);
    }
  }

  /* =========================
     BOTÃO LED
  ========================= */
  function alternarLed(): void { // funçao para inverter o estado do led quando clicado no botao
    const novoEstado = !ledLigado; // a variavel recebe a negaçao do estado anterior.
    setLedLigado(novoEstado); // (setLedLigado) = atualiza o estado do led

    enviarComando(novoEstado ? '1' : '0'); // enviar o valor do comando para a funçao que transmite o BLE.
  }

  return (
    <SafeAreaView style={styles.container}>
      <Text style={styles.titulo}>Robô Sumô BLE</Text>

      <Text style={styles.status}>{status}</Text>

      <TouchableOpacity style={styles.botaoConectar} onPress={procurarESP32}>
        <Text style={styles.textoBotao}>Conectar ESP32</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={[
          styles.botaoLed,
          { backgroundColor: ledLigado ? '#2ecc71' : '#e74c3c' },
        ]}
        onPress={alternarLed}
        disabled={!deviceConectado}
      >
        <Text style={styles.textoBotao}>
          {ledLigado ? 'LED LIGADO' : 'LED DESLIGADO'}
        </Text>
      </TouchableOpacity>
    </SafeAreaView>
  );
}

/* =========================
   ESTILOS
========================= */
const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#111',
  },
  titulo: {
    fontSize: 24,
    color: '#fff',
    marginBottom: 20,
  },
  status: {
    color: '#aaa',
    marginBottom: 20,
  },
  botaoConectar: {
    backgroundColor: '#3498db',
    padding: 15,
    borderRadius: 8,
    marginBottom: 20,
    width: 200,
    alignItems: 'center',
  },
  botaoLed: {
    padding: 15,
    borderRadius: 8,
    width: 200,
    alignItems: 'center',
  },
  textoBotao: {
    color: '#fff',
    fontWeight: 'bold',
  },
});
