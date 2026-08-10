# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## 프로젝트 성격

마인크래프트 베드락 에디션 Script API 예제 스크립트 모음집이다. 루트의 각 `.js` 파일은 **서로 독립적인 단일 애드온 스크립트**로, 하나씩 골라 비헤이비어 팩의 `scripts/main.js`로 복사해 사용한다. 파일 간 import 관계가 없고, 빌드 시스템·package.json·테스트도 없다. 주석과 사용자 안내 문구는 한국어로 작성한다.

`UndeadHunter/`만 예외적으로 스크립트 + 엔티티 JSON이 묶인 완성 애드온이다.

## 검증 명령

```bash
# 문법 검증 (ES 모듈이므로 --input-type=module 필수, node --check 단독으로는 import 문에서 실패)
node --input-type=module --check < 파일명.js

# manifest.json 유효성
node -e "JSON.parse(require('fs').readFileSync('manifest.json','utf8'))"
```

런타임 검증은 로컬에서 불가능하다. 실제 확인은 게임에 팩을 적용해야 하며, manifest.json 변경 시에는 마인크래프트 **완전 재시작**이 필요하다(월드 재입장/`/reload`로는 스크립트 변경만 반영됨).

## 배포 구조 (중요)

이 저장소는 소스 보관용이고, 게임이 실제로 로드하는 것은 별도 복사본이다:

```
C:\Users\ssaks\AppData\Roaming\Minecraft Bedrock\Users\Shared\games\com.mojang\development_behavior_packs\scriptAPI BP\
  ├── manifest.json      ← 저장소의 manifest.json과 별개 파일. 수동 동기화 필요
  └── scripts\main.js    ← 테스트할 스크립트를 여기로 복사
```

저장소 manifest만 고치고 배포 폴더를 안 고쳐서 "코드는 맞는데 게임에서 안 되는" 사고가 실제로 있었다. manifest를 바꿀 때는 반드시 양쪽을 확인할 것.

## API 채널 정책 (사용자 확정 방침)

**새로 작성하거나 조언하는 코드는 stable 채널 API만 사용한다.** `-beta`/`-alpha` 버전 제안 금지. 이 방침과 검증 절차는 사용자 레벨 스킬 `minecraft-scriptapi-verify`에 정리되어 있으므로, Script API 작업 시 해당 스킬을 따를 것. 핵심:

- API가 stable인지 판단할 때 검색 스니펫이나 로컬 `.d.ts`를 믿지 말고, 공식 문서 페이지 전체를 fetch해서 `::: moniker range="minecraft-bedrock-experimental"` 래퍼 유무로 확인한다.
- `world.beforeEvents/afterEvents.chatSend`는 stable에 존재하지 않는다(베타 전용). 채팅 명령어 대체는 `system.beforeEvents.startup` + `customCommandRegistry.registerCommand`(커스텀 슬래시 명령어) 또는 `system.afterEvents.scriptEventReceive`(`/scriptevent` 브릿지) — 둘 다 stable 확인됨. `chatCommand.js`가 커스텀 명령어 방식의 변환 예제다.
- **단, 기존 스크립트 대부분은 `chatSend`(베타)에 의존한다.** 사용자가 명시적으로 요청하지 않는 한 이들을 리라이트하지 말 것. 이 레거시 스크립트들이 로드되려면 manifest가 `-beta` 버전(`@minecraft/server: 2.5.0-beta`, `@minecraft/server-ui: 2.1.0-beta`)이어야 하며, stable 버전 문자열로 바꾸면 `chatSend`가 `undefined`가 되어 로드가 전부 깨진다(실제 발생했던 회귀).
- Education Edition은 베타 API 토글 자체가 없어 stable 전용이다.

## 반복적으로 틀리는 API 패턴 (2.x 기준)

- **before 이벤트와 커스텀 명령어 콜백은 restricted-execution(읽기 전용) 모드**로 실행된다. 그 안에서 `runCommand`, `setDynamicProperty`, `teleport`, `addItem`, `addEffect` 등 상태 변경 API를 직접 호출하면 예외가 발생한다(try/catch에 잡히면 조용히 기능이 죽는다). 반드시 `system.run(() => {...})`으로 감싸 지연 실행할 것. `event.cancel = true` 설정과 `sendMessage`는 동기적으로 해도 된다. 이 버그가 과거 20개 이상 파일에서 발견·수정됐다.
- `applyKnockback({x, z}, 수직강도)` — 2-인자 시그니처. 구식 4-인자 `(x, z, 세기, 높이)`는 제거됨.
- `player.selectedSlotIndex` — `selectedSlot`은 존재하지 않는 속성.
- `block.isValid` / `entity.isValid` — 프로퍼티. `isValid()` 메서드 호출은 TypeError.
- `system.beforeEvents.startup`은 제거된 API가 아니라 커스텀 명령어 등록의 정식 stable API다(과거 리뷰에서 "제거됨"으로 오진한 적 있음).
- **server-ui 2.0+ ModalFormData**: 기본값류 위치 인자가 옵션 객체로 바뀌었다. `slider(label, min, max, {valueStep, defaultValue})`, `textField(label, placeholder, {defaultValue})`, `toggle(label, {defaultValue})`, `dropdown(label, items, {defaultValueIndex})`. 구식 위치 인자(숫자/문자열/불리언을 마지막 인자로 직접 전달)는 쓰지 말 것.
- `@minecraft/server` stable 2.6.0→2.9.0 구간은 순수 추가만 있었음(2026-08-10 체인지로그 전수 확인). 위 2.x 패턴만 지키면 최신 stable에서도 그대로 유효하다.

## 리뷰 이력

`Script_API_Review_Report.md`가 지금까지의 검토·수정 이력 로그다. 대규모 수정을 하면 이 파일에 날짜와 근거(공식 문서 URL 수준)를 함께 기록한다. 과거 오진 정정 기록도 남아 있으니 리포트의 오래된 항목을 무조건 신뢰하지 말 것.
