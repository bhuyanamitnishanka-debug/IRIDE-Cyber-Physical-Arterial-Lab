// IRIDE V2.3 — ESP32-NOW diagnostics-only HIL telemetry node
// Target: ESP32 / ESP32-C3 with Arduino-ESP32 Core 3.x
// Emits newline-delimited JSON over USB Serial. NO motor outputs are driven.
// Configure a unique DEVICE_ID and the physical E-stop input for your board.

#include <esp_now.h>
#include <WiFi.h>

#define DEVICE_ID       "IRIDE-NODE-01" // Change for every physical node
#define MAGIC_BYTE      0xA5
#define PROTO_VERSION   0x01
#define CMD_DRIVE       0x01
#define CMD_ESTOP       0x02
#define CMD_CLEAR       0x03
#define ESTOP_PIN       27
#define WATCHDOG_MS     500
#define REPORT_MS       250

typedef struct __attribute__((packed)) {
  uint8_t magic;
  uint8_t version;
  uint8_t cmd;
  uint8_t seq;
  int16_t left;
  int16_t right;
  uint16_t crc;
} SwarmPacket;

portMUX_TYPE telemetryMux = portMUX_INITIALIZER_UNLOCKED;
volatile uint32_t lastRxMs = 0;
volatile uint32_t validFrames = 0;
volatile uint32_t crcErrors = 0;
volatile uint32_t malformedFrames = 0;
volatile uint32_t replayDrops = 0;
volatile int lastRssi = 0;
volatile uint8_t lastSeq = 0;
volatile bool hasSequence = false;
volatile bool softwareEstop = true;

uint16_t crc16(const uint8_t *data, size_t len) {
  uint16_t crc = 0xFFFF;
  for (size_t i = 0; i < len; i++) {
    crc ^= (uint16_t)data[i] << 8;
    for (int bit = 0; bit < 8; bit++) {
      crc = (crc & 0x8000) ? (crc << 1) ^ 0x1021 : (crc << 1);
    }
  }
  return crc;
}

void onDataRecv(const esp_now_recv_info_t *info, const uint8_t *data, int len) {
  if (len != sizeof(SwarmPacket)) {
    portENTER_CRITICAL(&telemetryMux);
    malformedFrames++;
    portEXIT_CRITICAL(&telemetryMux);
    return;
  }

  SwarmPacket packet;
  memcpy(&packet, data, sizeof(packet));
  if (packet.magic != MAGIC_BYTE || packet.version != PROTO_VERSION) {
    portENTER_CRITICAL(&telemetryMux);
    malformedFrames++;
    portEXIT_CRITICAL(&telemetryMux);
    return;
  }
  if (crc16((const uint8_t*)&packet, sizeof(packet) - 2) != packet.crc) {
    portENTER_CRITICAL(&telemetryMux);
    crcErrors++;
    portEXIT_CRITICAL(&telemetryMux);
    return;
  }

  const uint32_t now = millis();
  const bool physicalEstop = digitalRead(ESTOP_PIN) == LOW;
  portENTER_CRITICAL(&telemetryMux);
  if (hasSequence) {
    const uint8_t delta = (uint8_t)(packet.seq - lastSeq);
    if (delta == 0 || delta >= 128) {
      replayDrops++;
      portEXIT_CRITICAL(&telemetryMux);
      return;
    }
  }
  hasSequence = true;
  lastSeq = packet.seq;
  lastRxMs = now;
  lastRssi = info && info->rx_ctrl ? info->rx_ctrl->rssi : 0;
  validFrames++;
  if (packet.cmd == CMD_ESTOP) softwareEstop = true;
  if (packet.cmd == CMD_CLEAR && !physicalEstop) softwareEstop = false;
  portEXIT_CRITICAL(&telemetryMux);
}

void setup() {
  Serial.begin(115200);
  pinMode(ESTOP_PIN, INPUT_PULLUP);
  WiFi.mode(WIFI_STA);
  WiFi.disconnect();
  if (esp_now_init() == ESP_OK) {
    esp_now_register_recv_cb(onDataRecv);
  }
}

void loop() {
  static uint32_t lastReport = 0;
  const uint32_t now = millis();
  if (now - lastReport < REPORT_MS) return;
  lastReport = now;

  uint32_t rx, valid, crcBad, malformed, replay;
  int rssi;
  uint8_t seq;
  bool estop;
  portENTER_CRITICAL(&telemetryMux);
  rx = lastRxMs;
  valid = validFrames;
  crcBad = crcErrors;
  malformed = malformedFrames;
  replay = replayDrops;
  rssi = lastRssi;
  seq = lastSeq;
  estop = softwareEstop;
  portEXIT_CRITICAL(&telemetryMux);

  const bool physicalEstop = digitalRead(ESTOP_PIN) == LOW;
  const uint32_t age = now - rx;
  const bool stale = rx == 0 || age > WATCHDOG_MS;
  if (physicalEstop) estop = true;
  const char *state = (estop || physicalEstop) ? "ESTOP" : (stale ? "STALE" : "HEALTHY");

  Serial.printf(
    "{\"device_id\":\"%s\",\"fw\":\"iride-hil-0.1\",\"uptime_ms\":%lu,"
    "\"rx_age_ms\":%lu,\"rssi_dbm\":%d,\"last_seq\":%u,"
    "\"valid_frames\":%lu,\"crc_errors\":%lu,\"malformed_frames\":%lu,"
    "\"replay_drops\":%lu,\"physical_estop\":%s,\"software_estop\":%s,\"link_state\":\"%s\"}\n",
    DEVICE_ID, (unsigned long)now, (unsigned long)(rx == 0 ? 0 : age), rssi, seq,
    (unsigned long)valid, (unsigned long)crcBad, (unsigned long)malformed,
    (unsigned long)replay, physicalEstop ? "true" : "false", estop ? "true" : "false", state
  );
}
