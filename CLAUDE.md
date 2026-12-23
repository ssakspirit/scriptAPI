# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## 프로젝트 성격

마인크래프트 베드락 에디션 Script API 예제 스크립트 모음집이다. 루트의 각 `.js` 파일은 **서로 독립적인 단일 애드온 스크립트**로, 하나씩 골라 비헤이비어 팩의 `scripts/main.js`로 복사해 사용한다. `main.js`를 빼면 파일 간 import 관계가 없고, 빌드 시스템·package.json·테스트도 없다. 주석과 사용자 안내 문구는 한국어로 작성한다.

예외는 둘이다.
- `main.js`: 여러 스크립트를 함께 쓰기 위한 진입 파일(현재 `secureChest.js` + `emeraldBankSystem.js`). `import`만 있으며, 배포할 때 불러오는 파일들도 `scripts/`에 같이 복사해야 한다.
- `UndeadHunter/`: 스크립트 + 엔티티 JSON이 묶인 완성 애드온.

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
  └── scripts\main.js    ← 테스트할 스크립트를 여기로 복사 (여러 개면 main.js와 불러올 파일들을 함께 복사)
```

저장소 manifest만 고치고 배포 폴더를 안 고쳐서 "코드는 맞는데 게임에서 안 되는" 사고가 실제로 있었다. manifest를 바꿀 때는 반드시 양쪽을 확인할 것.

## API 채널 정책 (사용자 확정 방침)

**새로 작성하거나 조언하는 코드는 stable 채널 API만 사용한다.** `-beta`/`-alpha` 버전 제안 금지. 이 방침과 검증 절차는 사용자 레벨 스킬 `minecraft-scriptapi-verify`에 정리되어 있으므로, Script API 작업 시 해당 스킬을 따를 것. 핵심:

- API가 stable인지 판단할 때 검색 스니펫이나 로컬 `.d.ts`를 믿지 말고, 공식 문서 페이지 전체를 fetch해서 `::: moniker range="minecraft-bedrock-experimental"` 래퍼 유무로 확인한다.
- `world.beforeEvents/afterEvents.chatSend`는 stable에 존재하지 않는다(베타 전용). 채팅 명령어 대체는 `system.beforeEvents.startup` + `customCommandRegistry.registerCommand`(커스텀 슬래시 명령어) 또는 `system.afterEvents.scriptEventReceive`(`/scriptevent` 브릿지) — 둘 다 stable 확인됨. `chatCommand.js`가 커스텀 명령어 방식의 변환 예제다.
- **단, 기존 스크립트 중 43개는 베타 전용 API(`chatSend` 43개, `beforeEvents.playerPlaceBlock` 5개)에 의존한다.** 사용자가 명시적으로 요청하지 않는 한 이들을 리라이트하지 말 것. 이 레거시 스크립트들이 로드되려면 manifest가 `-beta` 버전이어야 하며, stable 버전 문자열로 바꾸면 `chatSend`가 `undefined`가 되어 로드가 전부 깨진다(실제 발생했던 회귀).
- **베타 버전 번호는 게임이 "현재" 지원하는 단 하나만 유효하다.** 구 베타 번호는 자동 승격되지 않고 `requested invalid version [2.6.0-beta] ... Current [beta] version is [2.9.0-beta]` 오류로 팩 전체가 로드 실패한다(2026-07-14 콘텐츠 로그로 실측). 따라서 게임 메이저 업데이트마다 manifest의 베타 번호를 갱신해야 한다. 현재값(게임 1.26.71 기준, 2026-12-24): `@minecraft/server: 2.13.0-beta`, `@minecraft/server-ui: 2.5.0-beta`, `server-admin`/`server-gametest: 1.0.0-beta`. 현재 베타 번호 확인법: 콘텐츠 로그(`%APPDATA%\Minecraft Bedrock\logs\ContentLog*.txt`)의 "Current [beta] version is" 문구, 또는 npm `@minecraft/server`의 `beta` dist-tag(`2.13.0-beta.1.26.71-stable` → `2.13.0-beta`). 설치된 게임 버전은 `Get-AppxPackage *Minecraft*`로 확인.
- Education Edition은 베타 API 토글 자체가 없어 stable 전용이다.

## 반복적으로 틀리는 API 패턴 (2.x 기준)

- **before 이벤트와 커스텀 명령어 콜백은 restricted-execution(읽기 전용) 모드**로 실행된다. 그 안에서 `runCommand`, `setDynamicProperty`, `teleport`, `addItem`, `addEffect` 등 상태 변경 API를 직접 호출하면 예외가 발생한다(try/catch에 잡히면 조용히 기능이 죽는다). 반드시 `system.run(() => {...})`으로 감싸 지연 실행할 것. `event.cancel = true` 설정과 `sendMessage`는 동기적으로 해도 된다. 이 버그가 과거 20개 이상 파일에서 발견·수정됐다.
- **스크립트 최상위 코드는 early-execution 모드**로 실행된다. 여기서 `world.getDynamicProperty`, `world.scoreboard.getObjective`, `world.getDimension` 등을 부르면 예외가 발생해 스크립트가 로드되지 않거나, try/catch에 잡히면 저장 데이터를 못 읽고 기본값으로 덮어쓴다. 초기 데이터 로드는 `world.afterEvents.worldLoad.subscribe(() => {...})`(stable) 안에서 할 것. 이벤트 구독과 `system.run*`은 최상위에서 해도 된다. 2026-12-24에 8개 파일에서 발견·수정됐다.
- `runCommand()`는 대상이 없어도 결과 객체를 반환하므로 `if (!result)`는 항상 거짓이다. `result.successCount`를 보거나 인벤토리를 직접 확인할 것.
- `clear <대상> <아이템> <data> <개수>` — 3번째 인자는 개수가 아니라 data다. 또 보유량이 부족해도 있는 만큼 지우고 성공으로 처리되므로, 대금 지급 전에 개수를 먼저 확인할 것.
- 폼을 닫으면 `canceled: true`이고 `formValues`/`selection`은 undefined다. 사용 전에 `canceled`를 확인할 것.
- 운영자 판별은 `player.playerPermissionLevel === PlayerPermissionLevel.Operator`(stable, 2.1.0+). `player.isOp()`는 제거됨.
- `applyKnockback({x, z}, 수직강도)` — 2-인자 시그니처. 구식 4-인자 `(x, z, 세기, 높이)`는 제거됨.
- `player.selectedSlotIndex` — `selectedSlot`은 존재하지 않는 속성.
- `block.isValid` / `entity.isValid` — 프로퍼티. `isValid()` 메서드 호출은 TypeError.
- `system.beforeEvents.startup`은 제거된 API가 아니라 커스텀 명령어 등록의 정식 stable API다(과거 리뷰에서 "제거됨"으로 오진한 적 있음).
- **server-ui 2.0+ ModalFormData**: 기본값류 위치 인자가 옵션 객체로 바뀌었다. `slider(label, min, max, {valueStep, defaultValue})`, `textField(label, placeholder, {defaultValue})`, `toggle(label, {defaultValue})`, `dropdown(label, items, {defaultValueIndex})`. 구식 위치 인자(숫자/문자열/불리언을 마지막 인자로 직접 전달)는 쓰지 말 것.
- `@minecraft/server` stable 2.6.0→2.12.0, `@minecraft/server-ui` 2.1.0→2.4.0 구간은 순수 추가만 있었음(2026-12-24 체인지로그 확인). 위 2.x 패턴만 지키면 최신 stable에서도 그대로 유효하다.
- `@minecraft/server-admin`의 `transferPlayer(player, { hostname, port })` — 옵션 객체 2-인자. 구식 `(player, ip, port)` 3-인자는 쓰지 말 것.
- `EntityHealthComponent`의 최대 체력은 `effectiveMax`. `maxValue`는 존재하지 않는 속성(undefined).
- **좌표만으로 위치를 구분하지 말 것.** 네더/엔드에도 같은 좌표가 있다. 위치를 저장할 때는 `dimension.id`를 함께 저장하고, 텔레포트는 `teleport(위치, { dimension })`으로 한다. 효과는 `world.getDimension("overworld")` 고정 대신 `player.dimension`에 적용한다.
- `dimension.runCommand()`는 월드 원점에서 실행된다. `r=5` 같은 범위 선택자나 위치를 생략한 `playsound`는 `execute positioned x y z run ...`으로 감쌀 것.
- `container.addItem()`은 자리가 없어도 예외를 던지지 않고 남은 아이템을 반환한다. 반환값을 `dimension.spawnItem`으로 떨어뜨릴 것.
- 손에 든 아이템을 없앨 때 `clear`를 쓰면 같은 종류의 다른 아이템이 지워질 수 있다. `container.setItem(slot, undefined)`로 슬롯을 직접 비울 것. 로어·이름을 바꿀 때는 새 `ItemStack`을 만들지 말고 원래 아이템을 수정해야 인챈트·내구도가 유지된다.
- `damageSource.damagingEntity`는 낙사 등에서 undefined다. `?.typeId`로 접근할 것.
- **afterEvents는 취소할 수 없다.** `event.cancel = true`를 after 이벤트에 써도 아무 효과가 없다. 데미지 무효화가 필요하면 health 컴포넌트로 체력을 되돌린다.
- `system.run` 안에서 바꾼 변수를 바로 다음 줄에서 확인하면 안 된다(콜백은 나중에 실행되므로 항상 초기값). 결과에 따른 후속 처리는 콜백 안에 넣을 것.

## 정적 검증 (타입 체크)

npm 타입 정의로 전체 스크립트를 한 번에 타입 체크하면 제거된 API·시그니처 변경을 기계적으로 잡을 수 있다(2026-10-31 도입). 스크래치 폴더에서 `npm i --legacy-peer-deps typescript@5 @minecraft/server@<beta dist-tag 버전> @minecraft/server-ui@<...> @minecraft/server-admin@<...>` 후 `allowJs`+`checkJs`로 `tsc --noEmit`. 단 `Entity`/`Player` 좁히기, 동적 프로퍼티 유니언 타입, 문자열 enum 리터럴(`"Chest"`, `"Location"`) 오류는 런타임에 문제없는 노이즈이므로 걸러서 볼 것. stable 버전 타입(`@minecraft/server@2.12.0` 등)으로 돌리면 베타 전용 API 의존 파일 목록이 나온다.

타입 체크는 early/restricted-execution 위반을 잡지 못한다. `.d.ts` 주석의 `can be called in early-execution mode` / `can't be called in restricted-execution mode` 표기를 기준으로 최상위 코드와 before 이벤트 콜백을 따로 점검할 것.

## 리뷰 이력

`Script_API_Review_Report.md`가 지금까지의 검토·수정 이력 로그다. 대규모 수정을 하면 이 파일에 날짜와 근거(공식 문서 URL 수준)를 함께 기록한다. 과거 오진 정정 기록도 남아 있으니 리포트의 오래된 항목을 무조건 신뢰하지 말 것.
