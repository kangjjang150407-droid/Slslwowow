# 파우스트 실험실

가상의 약품을 실험체 "파우스트"에게 주입하고 반응을 관찰하는 실험 게임입니다. 림버스 컴퍼니(Project Moon) 캐릭터의 비공식 2차 창작입니다. 현재는 기본 틀 단계입니다.

## 실행

`index.html`을 브라우저로 엽니다. 설치는 필요 없습니다.

## 구조

- `js/data.js`: 약품, 수치, 용량 정의 (약품을 추가하려면 `drugs`에 항목을 넣습니다)
- `js/character.js`: 표정 규칙과 고정 대사
- `img/`: 상태에 따라 바뀌는 스탠딩 그림과 실험실 배경
- `js/game.js`: 주입 규칙
- `js/ui.js`: 화면 표시와 입력
- `css/style.css`: 디자인과 주사 연출
- `tests/`: 규칙 테스트 (`node --test`)

## 안드로이드 APK

안드로이드 SDK와 JDK 17 이상을 설치한 뒤 `ANDROID_HOME`을 설정하고 실행합니다.

```
cd android && ./gradlew assembleDebug
```

결과물은 `android/app/build/outputs/apk/debug/app-debug.apk`입니다. 안드로이드 8 이상에서 동작하며, 빌드할 때마다 최상위 폴더의 게임 파일을 담으므로 게임은 원래 파일만 고치면 됩니다. `android/debug.keystore`는 테스트용 공개 키라 스토어 출시에는 쓸 수 없습니다.

## 로컬 AI 반응 (시험 중, 게임에는 미연결)

림버스 컴퍼니의 파우스트가 실험체가 된 설정으로, 주입과 대화에 AI가 대사로 답합니다. AI는 사용자의 브라우저 안에서 돌고 대화는 기기 밖으로 나가지 않습니다. 캐릭터의 권리는 Project Moon에 있으며 이 기능은 비공식 2차 창작입니다.

1. 저장소 폴더에서 `python3 -m http.server 8000`을 실행합니다. (파일을 직접 열면 동작하지 않습니다)
2. WebGPU를 지원하는 최신 크롬이나 엣지로 `http://localhost:8000/ai/`를 엽니다.

- `ai/faust.js`: 성격, 말투, 예시 대사 (말투를 바꾸려면 `examples`를 고칩니다)
- `ai/reaction.js`: AI에게 상황을 전달하고, 배역에서 벗어난 답을 거르는 규칙
- `ai/engine.js`: 브라우저 AI 엔진과 모델 목록
