# OSC Controller for RME TotalMix (Stream Deck 플러그인)

**한국어** | [English](README.en.md) | [日本語](README.ja.md)

Elgato Stream Deck의 키와 다이얼로 **RME TotalMix FX**를 조작하는 플러그인입니다. 페이더, 뮤트, 솔로, 게인, FX, 스냅샷을 키 하나로 다루고, 키와 다이얼 화면에서 레벨 미터를 볼 수 있습니다. TotalMix의 **Global OSC**로 직접 통신하므로 다른 프로그램은 필요 없습니다.

## 다운로드

[최신 릴리즈](https://github.com/KimTaehan0822/streamdeck-RME-Totalmix-OSC-Controller/releases/latest) 페이지에서 `RME-TotalMix-StreamDeck-v<버전>.zip`을 받아 압축을 풉니다. 이 문서와 PDF 사용설명서는 **v1.5.2** 기준입니다. 안에 들어 있는 파일은 아래와 같습니다.

- `RME-TotalMix.streamDeckPlugin`: 설치 파일
- 사용설명서 PDF (언어별로 하나씩)
  - `RME TotalMix 스트림덱 플러그인 사용설명서.pdf`: 한국어
  - `RME TotalMix Stream Deck Plugin Manual (English).pdf`: 영어
  - `RME TotalMix Stream Deck プラグイン 取扱説明書 (日本語).pdf`: 일본어
- `LICENSE.txt`: 이 플러그인의 라이선스 (MIT)
- `THIRD-PARTY-NOTICES.txt`: 함께 쓰인 오픈소스 고지

## 필요한 것

- Windows
- Stream Deck 소프트웨어 7.3 이상
- **TotalMix FX 2.1 이상**: Global OSC가 필요하며, 이전 버전은 지원하지 않습니다.
- 다이얼 액션을 쓰려면 Stream Deck +가 필요합니다. 키 액션은 모든 Stream Deck에서 쓸 수 있습니다.

## 빠른 시작

### 1. 플러그인 설치

`RME-TotalMix.streamDeckPlugin`을 더블클릭하고, Stream Deck 소프트웨어가 설치할지 물으면 승인합니다.

### 2. TotalMix에서 OSC 켜기

1. **Options → Enable OSC Control**을 켭니다. 이 스위치가 꺼져 있으면 TotalMix가 OSC를 전혀 받지 않습니다.
2. OSC 설정에서 **incoming 포트를 7001**, **outgoing 포트를 9001**로 맞춥니다.
3. **Remote Controller Address → IP or Host Name**에 `127.0.0.1`을 넣습니다. TotalMix와 Stream Deck이 같은 PC일 때의 값입니다. Windows에서는 이 칸이 비어 있으면 TotalMix가 상태를 돌려보내지 않습니다.
4. **Compatibility (Mode)**에서 **Global OSC**를 고르고 **Details**를 열어 아래처럼 맞춥니다.

| TotalMix 항목 | 설정 |
| --- | --- |
| Send changes | 켬 (필수) |
| Send all data on start | 끔 |
| Send status | 켬 (권장) |
| Re-send received | 켬 (권장) |
| Send faders in linear scale | 아무거나 (둘 다 지원) |

5. 레벨 미터를 보려면 OSC 메인 설정에서 **Send Peak Level Data**를 켜고 **Peak Hold**는 끕니다.

### 3. 첫 키 만들기

1. Stream Deck 소프트웨어의 액션 목록에서 **OSC Controller for RME TotalMix** 카테고리를 엽니다.
2. 예를 들어 **Fader(2-Button)** 를 키 두 개에 끌어다 놓습니다. 하나는 올리기, 하나는 내리기로 정하고 같은 채널을 고릅니다.
3. 채널 목록은 TotalMix에 연결되기 전에는 1~48 번호로 보이고, 연결되면 실제 채널 이름으로 바뀝니다.

## 연결 설정 (포트)

아무 액션이나 고른 뒤 설정 화면 맨 아래의 **▸ TotalMix connection (OSC)** 를 펼칩니다. 이 설정은 모든 액션이 함께 씁니다.

| 항목 | 기본값 |
| --- | --- |
| Host | `127.0.0.1` |
| TotalMix port | `7001` |
| Feedback port | `9001` |
| Sync timeout (ms) | `500` |

**OSC 포트가 다른 프로그램과 겹치는 경우**, 예를 들어 Bitfocus Companion의 TotalMix 모듈처럼 같은 포트를 쓰는 프로그램을 함께 켜 둔다면, 포트를 바꿔 주세요. TotalMix에서 두 번째 OSC 리모트를 켜서 다른 포트(예: incoming 7002 / outgoing 9002)를 정하고, 위 **TotalMix port**와 **Feedback port**에도 같은 번호를 넣으면 됩니다. 포트를 바꾸면 Stream Deck을 다시 시작하지 않아도 적용됩니다.

## 설정 화면 언어

설정 화면 맨 아래의 **▸ Language**를 펼쳐 **English / 한국어 / 日本語** 중에서 고릅니다. 고르는 즉시 설정 화면의 글자가 바뀌고, 모든 액션에 똑같이 적용됩니다. 처음 값은 English입니다. 키에 뜨는 글자(OFFLINE 등)와 액션 목록의 이름은 바뀌지 않습니다.

## 레벨미터 디자인

설정 화면의 **▸ Meter design**에서 레벨미터 모양을 고릅니다. **Dials**(VU Dial·Gain Dial)와 **Buttons**(Fader 키·Fader(2-Button))를 따로 고를 수 있고, Buttons를 **Same as dials**로 두면 다이얼과 같은 디자인을 씁니다. 고르면 2초 안에 바뀝니다.

| 디자인 | 모양 |
|---|---|
| Plugin (default) | 원래 모양 |
| Mix Studio Classic / Mix Studio Modern | TotalMix 옛 디자인·새 디자인의 색과 눈금(0·6·10·20·40·60) |
| Topping on Plate | TOPPING E2x2 앱의 미터 모양(이름판, 페이더 손잡이) |
| On Air / On Air Wide | OBS 오디오 믹서 모양(-60~0 dB) |
| Big number | 큰 페이더 숫자와 가는 L/R 막대 |
| VU Needle Drop | 아날로그 VU 바늘 |
| VU Needle Peak | VU 바늘 모양. 바늘이 TotalMix 피크 레벨을 그대로 가리킵니다(TotalMix 레벨미터 눈금, 평균과 피크 보정 없음) |
| Level Arc | 반원 게이지(다이얼 전용): 눈금, 실시간 레벨 호(초록·노랑·빨강), 파란 페이더 호, 가운데 큰 페이더 값 |
| Level Arc Clean | 눈금 없이 더 큰 반원 게이지(다이얼 전용): 실시간 레벨 호, 파란 페이더 호, 가운데 큰 페이더 값 |

**Level Arc**와 **Level Arc Clean**은 다이얼 전용이라 Dials 목록에만 있습니다. 버튼이 **Same as dials**여도 버튼은 원래 모양을 씁니다.

<a id="vu-peak-offset"></a>

### VU 바늘 설정

다이얼이나 버튼에서 **VU Needle Drop**을 고르면 아래 두 칸이 나타납니다.

- **VU 0 VU reference:** 0 VU가 되는 dBFS입니다(-14 / -18 / -20, 기본 -18). DAW의 VU 미터처럼 dBFS로 맞춥니다.
- **VU peak offset (dB):** TotalMix OSC는 RMS 없이 **피크** 값만 보냅니다(OSC 설정에 RMS 옵션이 없음). 바늘은 받은 피크에서 이 값을 빼고 약 0.3초 평균으로 움직입니다(0~15 dB, 기본 5).

피크와 실제 RMS의 차이는 소리마다 달라서, 값 하나로 모든 소리를 맞출 수는 없습니다. 주로 다루는 소리에 맞춰 고르세요. 아래는 2026-11-17에 Babyface Pro FS(TotalMix 기본 설정)에서 잰 값입니다.

| 소리 | 받은 피크 − 실제 RMS (dB) |
|---|---|
| 사각파 | 0 |
| 클리핑된 노이즈 | 1.9 |
| 사인파 (1 kHz·100 Hz) | 3.0 |
| 화이트 노이즈 | 4.8 |
| 실제 음악 (강하게 압축된 곡 두 곡) | 4.5~7 |
| 킥 드럼 같은 소리 | 8.3 |
| 핑크 노이즈 | 10.2 |
| 다이내믹이 큰 음악 같은 소리 | 11.4 |
| 말소리 같은 소리 | 14.5 |

권장 값: 음악 방송은 **5**, 테스트 사인파로 맞출 때는 **3**, 말소리 위주는 **10** 안팎. 세로 Fader(2-Button) 아래 숫자는 TotalMix가 보낸 피크 값 그대로입니다.

## 액션 목록

**채널 키**

| 액션 | 하는 일 |
| --- | --- |
| Mute / Solo | 채널 뮤트, 솔로 |
| Input option | 48V, Inst, Pad, AutoSet 켜기/끄기 |
| Output loopback | 출력 루프백 켜기/끄기 |
| Group | 그룹 설정, 토글 |

**값 조절 키** (누르고 있으면 반복합니다)

| 액션 | 하는 일 |
| --- | --- |
| Fader(2-Button) | 키 두 개로 페이더 올리기/내리기. 키에 레벨 미터 표시 |
| Fader | 페이더를 정한 값으로 설정, 정한 만큼 올리기/내리기, 또는 두 값 번갈아 |
| Pan | 팬 설정, 조절, 또는 두 값 번갈아 |
| Input gain | 입력 게인 올리기/내리기 |
| Global FX (Reverb / Echo) | 글로벌 리버브, 에코 켜기/끄기 |
| FX parameter | FX 파라미터 설정, 조절, 또는 두 값 번갈아 |

Fader와 FX parameter 키를 **Step by value** 모드로 쓰면 올리는 키에는 **파란 띠**와 `+1`, 내리는 키에는 **주황 띠**와 `−1`처럼 한 번에 바뀌는 양이 나옵니다. Stream Deck 앱에서 제목을 넣은 키는 띠가 위쪽에 나옵니다.

FX parameter 키와 FX Parameter Dial의 값은 항목마다 정해진 범위 안에서만 움직입니다. 리버브와 에코 볼륨은 -65 dB에서 +6 dB까지입니다.

Fader, Pan, FX parameter 키의 **Alternate two values** 모드는 누를 때마다 Value 1과 Value 2 사이를 오갑니다(예: -10 dB ↔ -30 dB, Fader에서 -65 dB 이하는 음소거). 키 상태가 두 개라서 Stream Deck 앱에서 상태별 아이콘과 제목을 정할 수 있습니다. v1.2.0 이전에 놓은 키는 지우고 다시 놓아야 상태가 두 개가 됩니다.

**다이얼 (Stream Deck +)**

| 액션 | 돌리면 | 누르면 |
| --- | --- | --- |
| VU Dial | 페이더 조절, 레벨 미터 표시 | 뮤트 (바꿀 수 있음) |
| Pan Dial | 팬 조절 | 가운데로 |
| Gain Dial | 게인 조절 | 뮤트, 48V, Pad 등 중 고른 기능 |
| FX Parameter Dial | FX 파라미터 조절 | 초기값으로 |

VU Dial은 설정 화면의 **▸ Press actions**에서 누르기와 누른 채 왼쪽·오른쪽으로 돌리기에 다른 동작(뮤트 켜기/끄기, 정한 볼륨으로 복귀 등)을 고를 수 있습니다.

**전역 키**

| 액션 | 하는 일 |
| --- | --- |
| Snapshot | 스냅샷을 번호로 불러오기 |
| Control Room | 컨트롤룸 기능 |
| Layout preset / TotalMix window | 화면 레이아웃, 창 전환 |

각 액션의 자세한 옵션은 함께 들어 있는 PDF 사용설명서를 보세요.

## 키에 뜨는 표시

| 표시 | 뜻 | 할 일 |
| --- | --- | --- |
| **OFFLINE** | TotalMix가 응답하지 않음 | TotalMix 실행, Enable OSC Control, 포트, 방화벽 확인 |
| **N/A** | 이 장치에 없는 기능 | 예: 48V가 없는 입력. 다른 채널을 고르세요 |
| **SET CHANNEL** | 채널을 아직 고르지 않음 | 설정 화면에서 채널 선택 |
| **SETUP** | 다른 필수 설정이 비어 있음 | 설정 화면에서 입력 |

## 문제 해결

- **계속 OFFLINE이에요:** TotalMix의 OSC 포트와 플러그인의 TotalMix port / Feedback port가 서로 맞는지 확인하세요. 다른 프로그램이 같은 포트를 쓰고 있다면 위 "연결 설정"처럼 포트를 바꾸세요.
- **레벨 미터가 움직이지 않아요:** TotalMix에서 Send Peak Level Data가 켜져 있는지 확인하세요.
- **Stream Deck을 다시 켜면 레벨미터 디자인 등 설정이 초기화돼요:** 일부 Windows 업데이트 뒤로 Stream Deck 앱이 저장된 플러그인 설정을 읽지 못하는 경우가 있습니다. v1.5.1부터 플러그인이 설정을 `%APPDATA%\com.haeunga0822.rme-totalmix\settings-backup.json`과 `%LOCALAPPDATA%\com.haeunga0822.rme-totalmix\settings-backup.json`에도 백업해 두고, 앱이 설정을 읽지 못하면 이 백업으로 되살립니다. 백업은 설정을 한 번 바꾼 뒤부터 만들어집니다.
- **키를 누르고 있지 않은데 계속 반복돼요:** 그 키를 한 번 더 누르면 멈춥니다. Multi Action 안에서는 반복하지 않고 한 번만 동작합니다.

## 직접 빌드하기

```bash
npm install
npm run pack
```

`npm run pack`을 실행하면 `.streamDeckPlugin` 파일이 만들어집니다.

## 고지

이 플러그인은 MIT 라이선스로 배포됩니다 (`LICENSE` 파일 참고). 이 플러그인이 사용하는 오픈소스의 라이선스는 `THIRD-PARTY-NOTICES.txt`에 있습니다. RME, TotalMix는 RME Audio의 상표이며, 이 플러그인은 RME와 관계없는 비공식 프로젝트입니다.
