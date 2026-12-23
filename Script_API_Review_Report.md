# Script API 2.5.0-beta 코드 리뷰 리포트

**검토 날짜**: 2026-01-02
**최종 업데이트**: 2026-01-03
**대상 폴더**: `C:\Users\ssaks\OneDrive - main\0nowcoding\scriptAPI`
**검토 기준**: Minecraft Bedrock Script API 2.5.0-beta 모범 사례

---

## 📋 수정 완료 현황

### ✅ 완료된 항목 (Issues #1-6)
- ✅ **Issue #1**: 명령어 실행 결과 검증 추가 (6개 파일)
- ✅ **Issue #2**: 존재하지 않는 API 속성 수정 (1개 파일)
- ✅ **Issue #3**: 타겟 셀렉터 오용 및 Script API 전환 (2개 파일)
- ✅ **Issue #4**: Dynamic Property 타입 검증 추가 (1개 파일)
- ✅ **Issue #5**: 비동기 블록/엔티티 유효성 재확인 (1개 파일)
- ✅ **Issue #6**: 메모리 누수 방지 (1개 파일)

**총 수정 파일**: 12개
**높은 우선순위 완료**: 100%
**중간 우선순위 완료**: 3/3

---

## 🔴 새로 발견된 높은 우선순위 이슈

### ~~Issue #7: system.beforeEvents.startup 제거됨~~ (❌ 오진 — 정정됨)

**정정 (2026-07-14)**: 이 이슈는 **잘못된 정보**였습니다.

`system.beforeEvents.startup`은 제거된 것이 아니라 **Script API 2.0.0에서 새로 추가된, 커스텀 명령어 등록의 정식 API**입니다. `figureMaker.js`의 현재 코드가 올바른 최신 문법이므로 수정하면 안 됩니다.

```javascript
// ✅ 올바른 최신 문법 (figureMaker.js 현재 코드)
system.beforeEvents.startup.subscribe(e => {
    const registry = e.customCommandRegistry;
    registry.registerCommand({ ... }, callback);
});
```

**선택적 개선사항** (동작에는 문제 없음):
- 파라미터 타입에 문자열 `"Location"` 대신 `CustomCommandParamType` enum 사용
- `permissionLevel: 1` 대신 `CommandPermissionLevel.GameDirectors` 사용

---

### Issue #8: player.isOp() 제거됨 (CRITICAL)

**우선순위**: 🔴 높음 (즉시 수정 필요)
**영향받는 파일**: 9개

**위치**:
- `advancedCouponManagementSystem.js`
- `PvPtomb_autoRespawn.js`
- `PvPtomb_2.js`
- `PvPtomb.js`
- `denyBlock.js` (Lines 45, 66)
- `allowBlock.js` (Lines 44, 65)
- `welcomemute.js` (Line 48)
- `welcomemessage.js` (Line 116)
- `setDenyBlock.js` (Lines 86, 99)

**문제점**:
```javascript
// ❌ 현재 - 제거된 메서드 사용
if (!player.isOp()) {
    ev.cancel = true;
    player.sendMessage(`§c이 영역에서는 블록을 파괴할 수 없습니다.`);
}
```

`player.isOp()` 메서드가 **Script API에서 제거**되었습니다. 런타임 오류가 발생합니다.

**권장 수정**:
```javascript
// ✅ 수정 - 태그 기반 권한 시스템 사용
if (!player.hasTag("admin")) {
    ev.cancel = true;
    player.sendMessage(`§c이 영역에서는 블록을 파괴할 수 없습니다.`);
}
```

**관리자 설정 방법**:
```
/tag @p add admin
```

**수정 효과**:
- 런타임 오류 제거
- 더 유연한 권한 시스템 (여러 권한 레벨 가능)

---

### Issue #9: isFirstEvent 속성 사용 문제

**우선순위**: 🔴 높음
**영향받는 파일**: 3개

**위치**:
- `blockInteraction.js` (Line 97)
- `interactiveBlockMenuSystem.js` (Line 123)
- `BlockProtector.js` (Line 106)

**문제점**:
```javascript
// ❌ 현재 - 이벤트 누락 가능성
world.beforeEvents.playerInteractWithBlock.subscribe(e => {
    if (e.isFirstEvent) {
        // 상호작용 처리
    }
});
```

`isFirstEvent` 속성에만 의존하면 일부 이벤트가 누락될 수 있습니다.

**권장 수정 (옵션 1 - 간단한 경우)**:
```javascript
// ✅ 수정 - isFirstEvent 체크 제거
world.beforeEvents.playerInteractWithBlock.subscribe(e => {
    const player = e.player;
    const block = e.block;
    // 상호작용 직접 처리
});
```

**권장 수정 (옵션 2 - 중복 방지가 중요한 경우)**:
```javascript
// ✅ 수정 - 디바운싱 추가
const interactionCooldowns = new Map();
const DEBOUNCE_MS = 100;

world.beforeEvents.playerInteractWithBlock.subscribe(e => {
    const key = `${e.player.id}_${e.block.location.x}_${e.block.location.y}_${e.block.location.z}`;
    const now = Date.now();
    const lastInteraction = interactionCooldowns.get(key) || 0;

    if (now - lastInteraction < DEBOUNCE_MS) return;
    interactionCooldowns.set(key, now);

    // 상호작용 처리
});
```

**수정 효과**:
- 모든 이벤트 정상 처리
- 중복 이벤트 제어 가능

---

### Issue #10: 명령어 실행 결과 검증 누락 (Widespread)

**우선순위**: 🔴 높음
**영향받는 파일**: 30+ 파일

**대표 예시**:
- `survivalInstinct.js` (Lines 49-51)
- `shulkerBoxShop.js` (Line 168)
- `knockbackItem.js` (Lines 47-55)
- 기타 다수

**문제점**:
```javascript
// ❌ 현재 - 성공 여부 미확인
hurtEntity.runCommand(`effect @s resistance 3 1 true`);
hurtEntity.runCommand(`effect @s speed 3 1 true`);
```

명령어 실행 실패 시 아무런 피드백 없이 조용히 실패합니다.

**권장 수정**:
```javascript
// ✅ 수정 - 결과 검증 추가
const resistanceResult = hurtEntity.runCommand(`effect @s resistance 3 1 true`);
const speedResult = hurtEntity.runCommand(`effect @s speed 3 1 true`);

if (resistanceResult.successCount === 0 || speedResult.successCount === 0) {
    console.warn("생존 본능 효과 적용 실패");
}

// 💡 더 나은 방법 - API 직접 사용
hurtEntity.addEffect("resistance", 60, { amplifier: 1, showParticles: true });
hurtEntity.addEffect("speed", 60, { amplifier: 1, showParticles: true });
```

**수정 효과**:
- 실패 감지 및 로깅
- 더 안정적인 동작

---

### Issue #11: Dynamic Property 크기 제한 미고려

**우선순위**: 🔴 높음 (데이터 손실 위험)
**영향받는 파일**: 다수

**대표 예시**:
- `BlockProtector.js` (Lines 34-51)

**문제점**:
```javascript
// ❌ 현재 - 크기 체크 없음
function saveProtectedAreas(areas) {
    try {
        world.setDynamicProperty(DB_KEY, JSON.stringify(areas));
    } catch (error) {
        console.warn("데이터 저장 실패:", error);
    }
}
```

Dynamic Property는 **속성당 약 16KB, 전체 1MB** 제한이 있습니다. 큰 데이터는 조용히 저장 실패합니다.

**권장 수정**:
```javascript
// ✅ 수정 - 크기 검증 추가
const MAX_DYNAMIC_PROPERTY_SIZE = 15000; // 여유 공간 확보

function saveProtectedAreas(areas) {
    try {
        const jsonData = JSON.stringify(areas);

        if (jsonData.length > MAX_DYNAMIC_PROPERTY_SIZE) {
            console.error("보호 영역 데이터가 크기 제한 초과!");

            // 옵션 1: 경고 및 일부 데이터 저장
            const truncatedAreas = areas.slice(0, Math.floor(areas.length * 0.8));
            world.setDynamicProperty(DB_KEY, JSON.stringify(truncatedAreas));

            // 사용자에게 알림
            const admins = world.getAllPlayers().filter(p => p.hasTag("admin"));
            admins.forEach(admin => {
                admin.sendMessage("§c경고: 보호 영역 데이터가 너무 큽니다!");
            });

            return false;
        }

        world.setDynamicProperty(DB_KEY, jsonData);
        return true;
    } catch (error) {
        console.warn("데이터 저장 실패:", error);
        return false;
    }
}
```

**수정 효과**:
- 데이터 손실 방지
- 크기 초과 조기 감지

---------------여기까지 수정완료----------------------------------

### Issue #12: 메모리 누수 위험 (Interval 정리 미흡)

**우선순위**: 🔴 높음
**영향받는 파일**: PvPtomb 시리즈

**위치**:
- `PvPtomb.js` (Lines 108-164)
- `PvPtomb_2.js`
- `PvPtomb_autoRespawn.js`

**문제점**:
```javascript
// ❌ 현재 - 인터벌 추적 미흡
const armorStandCheck = system.runInterval(() => {
    try {
        const onlinePlayer = world.getAllPlayers().find(p => p.name === entity.name);
        if (!onlinePlayer) {
            system.clearRun(armorStandCheck);
            tombMap.delete(entity.name);
            return;
        }
        // ...
    } catch (error) {
        system.clearRun(armorStandCheck);
        tombMap.delete(entity.name);
    }
}, 10);
```

스크립트 재로드 시 interval이 정리되지 않아 메모리 누수 및 성능 저하 가능성이 있습니다.

**권장 수정**:
```javascript
// ✅ 수정 - 전역 인터벌 추적 및 정리
const activeIntervals = new Set();

function createTombInterval(intervalFn, delay) {
    const intervalId = system.runInterval(intervalFn, delay);
    activeIntervals.add(intervalId);
    return intervalId;
}

function cleanupInterval(intervalId) {
    system.clearRun(intervalId);
    activeIntervals.delete(intervalId);
}

// 사용 예시
const armorStandCheck = createTombInterval(() => {
    try {
        const onlinePlayer = world.getAllPlayers().find(p => p.name === entity.name);
        if (!onlinePlayer) {
            cleanupInterval(armorStandCheck);
            tombMap.delete(entity.name);
            return;
        }
        // ...
    } catch (error) {
        cleanupInterval(armorStandCheck);
        tombMap.delete(entity.name);
    }
}, 10);

// 스크립트 종료 시 모든 인터벌 정리
// (worldUnload 이벤트가 있다면)
world.afterEvents.worldUnload?.subscribe(() => {
    activeIntervals.forEach(id => system.clearRun(id));
    activeIntervals.clear();
    console.log("[PvPtomb] 모든 인터벌 정리 완료");
});
```

**수정 효과**:
- 메모리 누수 방지
- 장시간 실행 안정성 향상

---

## 🟡 중간 우선순위 이슈

### Issue #13: world.getDimension() 네임스페이스 누락

**우선순위**: 🟡 중간
**영향받는 파일**: 19개

**대표 예시**:
- `knockbackItem.js` (Line 43)
- `shulkerBoxShop.js` (Line 153)
- `PvPtomb.js` (Lines 52, 119, 182)

**문제점**:
```javascript
// ⚠️ 현재 - 네임스페이스 누락
const dimension = world.getDimension("overworld");
```

**권장 수정**:
```javascript
// ✅ 수정 - 명시적 네임스페이스 사용
const dimension = world.getDimension("minecraft:overworld");
// Nether: "minecraft:the_nether"
// End: "minecraft:the_end"

// 💡 더 나은 방법 - 플레이어의 현재 차원 사용
const dimension = player.dimension;
```

**수정 효과**:
- 미래 호환성 향상
- 코드 명확성 증가

---

### Issue #14: runCommand() 과다 사용 (API 직접 호출 가능)

**우선순위**: 🟡 중간 (성능 개선)
**영향받는 파일**: 30+ 파일 (215+ 발생)

**대표 예시 1 - 파티클**:
```javascript
// ❌ 현재
dimension.runCommand(`particle minecraft:explosion_particle ${loc.x} ${loc.y} ${loc.z}`);

// ✅ 수정
dimension.spawnParticle("minecraft:explosion_particle", loc);
```

**대표 예시 2 - 아이템 제거**:
```javascript
// ❌ 현재
player.runCommand(`clear @s emerald 0 ${item.price}`);

// ✅ 수정 - Inventory API 사용
const inventory = player.getComponent("inventory").container;
let remaining = item.price;

for (let i = 0; i < inventory.size && remaining > 0; i++) {
    const slotItem = inventory.getItem(i);
    if (slotItem?.typeId === "minecraft:emerald") {
        const toRemove = Math.min(slotItem.amount, remaining);
        if (slotItem.amount > toRemove) {
            slotItem.amount -= toRemove;
            inventory.setItem(i, slotItem);
        } else {
            inventory.setItem(i, undefined);
        }
        remaining -= toRemove;
    }
}
```

**대표 예시 3 - 효과 적용**:
```javascript
// ❌ 현재
entity.runCommand(`effect @s resistance 3 1 true`);

// ✅ 수정
entity.addEffect("resistance", 60, { amplifier: 1, showParticles: true });
```

**수정 효과**:
- 성능 향상
- 오류 처리 개선
- 타입 안전성 증가

---

### Issue #15: 타입 검증 누락 (Dynamic Property)

**우선순위**: 🟡 중간
**영향받는 파일**: 다수

**대표 예시**:
- `rank_byChat.js` (Lines 23-27)

**문제점**:
```javascript
// ⚠️ 현재 - 타입 검증 불충분
const rank = player.getDynamicProperty(`rank`);
if (typeof rank == "undefined") {
    player.nameTag = "[ 뉴비 ] " + player.name;
} else {
    player.nameTag = "[ " + rank + " ] " + player.name;
}
```

**권장 수정**:
```javascript
// ✅ 수정 - 완전한 타입 검증
const rank = player.getDynamicProperty(`rank`);
if (typeof rank === "string" && rank.length > 0) {
    player.nameTag = "[ " + rank + " ] " + player.name;
} else {
    player.nameTag = "[ 뉴비 ] " + player.name;
}
```

**수정 효과**:
- 데이터 손상 대응
- 예기치 않은 동작 방지

---

### Issue #16: Null/Undefined 체크 누락

**우선순위**: 🟡 중간
**영향받는 파일**: 다수

**대표 예시**:
- `autoBlockCollectorSystem.js` (Line 69)

**문제점**:
```javascript
// ⚠️ 현재 - 컴포넌트 존재 확인 없음
const inventory = player.getComponent("inventory").container;
```

**권장 수정**:
```javascript
// ✅ 수정 - 단계별 null 체크
const inventoryComp = player.getComponent("inventory");
if (!inventoryComp) {
    console.warn("Inventory component not found");
    return;
}

const inventory = inventoryComp.container;
if (!inventory) {
    console.warn("Inventory container not accessible");
    return;
}

// 이제 안전하게 사용 가능
```

**수정 효과**:
- 런타임 크래시 방지
- 디버깅 용이

---

### Issue #17: block.isValid() 불필요한 호출

**우선순위**: 🟡 중간 (코드 정리)
**영향받는 파일**: 1개

**위치**:
- `interactiveBlockMenuSystem.js` (Line 125)

**문제점**:
```javascript
// ⚠️ 현재 - 이벤트에서 받은 블록은 항상 유효
if (block.isValid() && !item && (block.typeId === "minecraft:diamond_block" || block.typeId === "minecraft:emerald_block")) {
    // ...
}
```

**권장 수정**:
```javascript
// ✅ 수정 - isValid() 제거
if (!item && (block.typeId === "minecraft:diamond_block" || block.typeId === "minecraft:emerald_block")) {
    e.cancel = true;
    system.run(() => {
        showBlockUI(player, block.typeId, block.location);
    });
}
```

**수정 효과**:
- 코드 간결화
- 불필요한 검사 제거

---

## 🟢 낮은 우선순위 이슈 (선택사항)

### Issue #18: 에러 로깅 개선

**우선순위**: 🟢 낮음
**영향받는 파일**: 모든 파일

**현재 상태**:
```javascript
// 현재 - 간단한 로깅
catch (error) {
    console.warn("오류:", error);
}
```

**권장 개선**:
```javascript
// 개선 - 구조화된 에러 정보
catch (error) {
    console.warn("[System Error]", {
        location: "emeraldBankSystem.withdraw",
        player: player.name,
        error: error.message || String(error),
        timestamp: new Date().toISOString()
    });

    // 개발 모드에서만 상세 정보
    if (DEBUG_MODE) {
        console.error(error.stack);
    }
}
```

**개선 효과**:
- 디버깅 시 문제 위치 빠르게 파악
- 프로덕션 환경에서 로그 필터링 용이
- 오류 발생 시간 추적 가능

---

### Issue #19: Map 크기 제한 추가

**우선순위**: 🟢 낮음
**영향받는 파일**: Map을 사용하는 모든 파일

**현재 상태**:
```javascript
// 현재 - 크기 제한 없음
const cache = new Map();
cache.set(key, value); // 무한정 증가 가능
```

**권장 개선**:
```javascript
// 개선 - 최대 크기 제한
const MAX_CACHE_SIZE = 1000;
const cache = new Map();

function addToCache(key, value) {
    if (cache.size >= MAX_CACHE_SIZE) {
        // 가장 오래된 항목 제거 (FIFO)
        const firstKey = cache.keys().next().value;
        cache.delete(firstKey);
    }
    cache.set(key, value);
}
```

**개선 효과**:
- 메모리 사용량 상한선 설정
- 예측 가능한 성능
- 장시간 실행 시 안정성 향상

**참고**: Issue #6에서 evasionSystem.js의 메모리 누수는 이미 해결되었습니다. 이 항목은 다른 Map 사용 사례에 적용할 수 있는 추가 최적화입니다.

---

## ✅ 올바르게 구현된 부분

### 1. 이벤트 구독 패턴
- ✅ 모든 파일이 루트 레벨에서 이벤트 구독
- ✅ 콜백 내부에서 구독하는 안티패턴 없음

### 2. Vector3 객체 사용
- ✅ 대부분의 파일이 올바르게 Vector3 객체 사용
- ✅ `{x, y, z}` 형식 준수

### 3. 틱/밀리초 사용
- ✅ `system.runTimeout()`, `system.runInterval()` 올바르게 사용
- ✅ 틱 단위(20틱 = 1초) 정확히 이해하고 사용

### 4. runCommand 사용
- ✅ 모든 파일에서 `runCommand()` 사용 (runCommandAsync 제거 완료)
- ✅ 명령어 결과 검증 추가 완료

---

## 📊 최종 통계

### 이전 검토 완료 항목 (Issues #1-6)

| 이슈 | 설명 | 상태 | 파일 수 |
|------|------|------|---------|
| **Issue #1** | 명령어 결과 검증 | ✅ 완료 | 6개 |
| **Issue #2** | 존재하지 않는 API 속성 | ✅ 완료 | 1개 |
| **Issue #3** | 타겟 셀렉터 오용 | ✅ 완료 | 2개 |
| **Issue #4** | Dynamic Property 타입 검증 | ✅ 완료 | 1개 |
| **Issue #5** | 비동기 블록 유효성 | ✅ 완료 | 1개 |
| **Issue #6** | 메모리 누수 방지 | ✅ 완료 | 1개 |

**이전 검토 완료율**: 100% (12개 파일 수정 완료)

---

### 새로 발견된 이슈 (Issues #7-19)

#### 🔴 높은 우선순위 (즉시 수정 필요)

| 이슈 | 설명 | 영향 파일 | 심각도 |
|------|------|----------|--------|
| ~~**Issue #7**~~ | ~~system.beforeEvents.startup 제거됨~~ | 오진 | 정정됨 - 정상 API |
| **Issue #8** | player.isOp() 제거됨 | 9개 | CRITICAL - 런타임 오류 |
| **Issue #9** | isFirstEvent 사용 문제 | 3개 | HIGH - 이벤트 누락 |
| **Issue #10** | 명령어 결과 검증 누락 | 30+ | HIGH - 조용한 실패 |
| **Issue #11** | Dynamic Property 크기 제한 | 다수 | HIGH - 데이터 손실 |
| **Issue #12** | Interval 메모리 누수 | 3개 | HIGH - 성능 저하 |

#### 🟡 중간 우선순위 (권장 수정)

| 이슈 | 설명 | 영향 파일 |
|------|------|----------|
| **Issue #13** | getDimension 네임스페이스 누락 | 19개 |
| **Issue #14** | runCommand 과다 사용 | 30+ (215+ 발생) |
| **Issue #15** | Dynamic Property 타입 검증 누락 | 다수 |
| **Issue #16** | Null/Undefined 체크 누락 | 다수 |
| **Issue #17** | block.isValid() 불필요한 호출 | 1개 |

#### 🟢 낮은 우선순위 (선택사항)

| 이슈 | 설명 | 영향 파일 |
|------|------|----------|
| **Issue #18** | 에러 로깅 개선 | 모든 파일 |
| **Issue #19** | Map 크기 제한 추가 | Map 사용 파일 |

**새로 발견된 이슈 요약**:
- 🔴 높은 우선순위: **6개** (40+ 영향 파일)
- 🟡 중간 우선순위: **5개** (50+ 영향 파일)
- 🟢 낮은 우선순위: **2개** (선택사항)

**⚠️ 중요**: 높은 우선순위 이슈는 스크립트 로드 실패, 런타임 오류, 데이터 손실을 초래할 수 있으므로 즉시 수정이 필요합니다.

---

## 🎯 권장 다음 단계

### 즉시 수행 (CRITICAL)
- [x] ~~**Issue #7**: figureMaker.js의 system.beforeEvents.startup 제거~~ → 오진으로 확인, 수정 불필요 (2026-07-14)
- [ ] **Issue #8**: 9개 파일의 player.isOp()를 hasTag("admin")으로 변경
- [ ] 관리자에게 `/tag @s add admin` 명령어 실행 안내

### 단기 수행 (1-2일 내)
- [ ] **Issue #9**: isFirstEvent 사용 패턴 검토 및 수정 (3개 파일)
- [ ] **Issue #10**: 주요 파일의 runCommand() 결과 검증 추가
- [ ] **Issue #11**: BlockProtector.js 등 Dynamic Property 크기 체크 추가
- [ ] **Issue #12**: PvPtomb 시리즈 interval 관리 개선 (3개 파일)

### 중기 수행 (1주일 내)
- [ ] **Issue #13**: getDimension() 호출 시 네임스페이스 추가 (19개 파일)
- [ ] **Issue #14**: 핵심 기능의 runCommand()를 API 직접 호출로 변경
- [ ] **Issue #15-16**: 타입 검증 및 null 체크 추가

### 장기 개선 (선택사항)
- [ ] **Issue #17**: 불필요한 isValid() 호출 제거
- [ ] **Issue #18**: 구조화된 에러 로깅 시스템 구축
- [ ] **Issue #19**: Map 크기 제한 로직 추가

### 테스트 및 검증
- [ ] Minecraft에서 수정된 스크립트 로드 테스트
- [ ] 각 기능별 동작 확인
- [ ] 오류 로그 모니터링 (특히 CRITICAL 수정 후)
- [ ] 관리자 권한 시스템 테스트 (admin 태그)

### 문서화
- [ ] 각 스크립트의 기능 문서화
- [ ] 사용 방법 및 설정 가이드 작성 (특히 admin 태그)
- [ ] 주요 변경 사항 changelog 작성

---

## 📚 참고 자료

- [Script API 공식 문서](https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/)
- [Bedrock Wiki - Scripting](https://wiki.bedrock.dev/scripting/scripting-intro)
- [Script API 버전 매핑](https://learn.microsoft.com/en-us/minecraft/creator/documents/scripting/versioning)

---

## 📝 수정 이력

**2026-12-24 (동작 버그 점검 — 33개 파일 수정)**:
- 🔴 **차원을 구분하지 않던 문제**:
  - `secureChest.js`/`secureBarrel.js`: 네더·엔드의 같은 좌표 컨테이너까지 잠김 → 저장 키에 차원 ID 추가(오버월드는 기존 형식 유지)
  - `BlockProtector.js`/`setDenyBlock.js`: 보호 영역이 모든 차원에 적용됨 → 차원 저장(차원 정보가 없는 예전 영역은 기존처럼 모든 차원에 적용)
  - `warpSystem.js`/`tpManager.js`/`locationManager.js`/`UItp.js`/`LetterOfReturn.js`: 텔레포트에 차원을 지정하지 않아 현재 차원의 엉뚱한 곳으로 이동
  - `PvPtomb.js`/`PvPtomb_autoRespawn.js`: 오버월드에서만 묘비를 찾아 네더·엔드에서 죽으면 관전자 모드에서 부활하지 못함
  - `knockbackItem.js`/`customEnchantmentSystem.js`(4곳)/`infinitemining.js`: 효과가 다른 차원에 적용됨
- 🔴 **잠금 우회 수정** (`secureChest.js`/`secureBarrel.js`): 한 명이 비밀번호를 맞추면 다른 사람이 먼저 열 수 있던 문제, 폭발로 부술 수 있던 문제(`beforeEvents.explosion` + `setImpactedBlocks`, stable 확인), `secureBarrel.js`에서 황금 괭이만 있으면 비밀번호 없이 해제되던 문제
- 🔴 **아이템·비용 손실**: `customEnchantmentSystem.js`(이미 같은 레벨이어도 비용 차감, 파괴 확률 10%가 사실상 적용되지 않음), `setLore.js`(인챈트·내구도 소실, `!로어추가`가 `!로어`도 함께 실행), `itemEnhancement.js`/`itemEnhancementlore.js`/`LetterOfReturn.js`(`clear`가 같은 종류의 다른 아이템을 지울 수 있음), `itemrepair.js`(창을 연 뒤 아이템을 바꾸면 비용만 차감), `autoBlockCollectorSystem.js`/`mobReword.js`(인벤토리가 가득 차면 아이템 소실)
- ✅ **오류·논리**: `killCount.js`(자연사 시 TypeError), `noWalling.js`/`title_scoreboard.js`(목표 생성 전 TypeError), `timer.js`(숫자 없이도 시작), `quizGame.js`(종료가 오답 처리됨, 설명의 명령어 이름 불일치), `rank_byChat.js`(칭호 대문자 소실), `gachablock.js`(전설 상자가 희귀 상자 안에 중첩되어 동작 안 함), `keepinventory.js`(재시작 후 상태 표시가 실제와 다름), `interactiveBlockMenuSystem.js`(베드락에 없는 `glowing` 효과 → 화염 저항), `blockInteraction.js`(범위 선택자·소리가 월드 원점 기준), `breakBlock.js`(띄어쓰기가 있는 이름), `emeraldBankSystem.js`(출금 가능액 표시), `showHP_entities.js`(한 엔티티 오류로 전체 중단)
- ⚠️ **동작 변경**: `setDenyBlock.js` 명령어는 관리자만 사용 가능. 인챈트 실패 시 설명대로 10% 확률로 아이템 파괴
- 🧪 검증: 문법·타입(새 오류 없음)·early/restricted 스캔·전체 로드 테스트, 모의 월드에서 잠금 86개·기타 32개 동작 테스트 통과(기타 32개 중 28개는 수정 전 코드에서 실패). 실제 게임 내 테스트는 하지 않음
- 📋 한 줄씩 검토하지 못한 파일: `guildManager.js`, `guildManager_2.js`, `customEnchantmentSystem.js`(위 수정 부분 외), `figureMaker.js`, `monsterBattleSimulator.js`, `uiInventoryShopSystem*.js`의 관리자 기능
- 📚 근거: learn.microsoft.com/minecraft/creator — scriptapi/minecraft/server/worldbeforeevents(explosion), .../explosionbeforeevent, 효과 ID는 npm `@minecraft/vanilla-data`

**2026-12-24 (게임 1.26.71 / @minecraft/server 2.12.0 stable·2.13.0-beta 기준 재검증)**:
- 🔴 **manifest 베타 버전 갱신**: 설치된 게임이 1.26.71로 올라가 `2.12.0-beta`/`2.4.0-beta`가 무효가 됨 → 저장소·배포 폴더 모두 `@minecraft/server: 2.13.0-beta`, `@minecraft/server-ui: 2.5.0-beta`로 갱신 (npm `beta` dist-tag `*.1.26.71-stable` 기준. 게임 내 확인은 아직 안 함)
- 🔴 **early-execution 위반 8개 파일 수정** (최상위 코드에서 월드 데이터 접근 → 예외). 초기화를 `world.afterEvents.worldLoad`(stable)로 이동:
  - 스크립트가 로드되지 않던 파일: `locationManager.js`, `tpManager.js`, `setDenyBlock.js`
  - 저장 데이터를 못 읽고 이후 저장 시 덮어쓰던 파일: `secureChest.js`(잠금 정보), `uiInventoryShopSystem.js`/`uiInventoryShopSystemScoreboard.js`(상점 재고·구매 기록)
  - 스코어보드가 생성되지 않던 파일: `guildManager_2.js`, `monsterBattleSimulator.js`
  - `secureBarrel.js`는 `system.run`으로 이미 회피 중이었으나 같은 방식으로 통일
- 🔴 **거래 버그 수정**:
  - `emeraldBankSystem.js`: `clear ... emerald ${amount}`에서 amount가 data 자리에 들어감 → `emerald 0 ${amount}`
  - `UIStoreSellBuy.js`: 판매 시 아이템을 먼저 제거한 뒤 보유량을 검사해, 남은 수량이 부족하면 대금을 받지 못함 → 제거를 마지막으로 이동
  - `uiInventoryShopSystemScoreboard.js`: 보유량보다 많이 팔아도 전액 지급됨 → 개수 사전 확인 추가
  - `itemExchangeandEnhancementSystem.js`: `runCommand(testfor)` 결과 객체를 참/거짓으로 써서 에메랄드 없이도 강화 가능 → 인벤토리 직접 확인. 존재하지 않는 `./Enhancement/itemEnhancement.js` import로 로드가 실패하던 문제도 제거
  - `sendMoney.js`: 점수가 없는 플레이어의 잔액이 `undefined`라 비교를 통과 → 0으로 처리. 금액 정규식을 숫자 전용으로 강화
- ✅ **폼 취소 처리 추가** (`formValues` undefined 접근 TypeError): `UIStore.js`, `UIStoreSellBuy.js`(2곳), `npcUiStore.js`, `rank.js`, `rank+UIinfo.js`, `sendMoney.js`. `guildManager.js`/`guildManager_2.js`는 가입 요청 창을 닫기만 해도 거절되던 문제 수정
- ✅ `playerEnhancement.js`: `!강화` 처리를 `system.run`으로 지연 (chatSend before 이벤트에서 아이템·효과 변경)
- ✅ **운영자 판별 최신화 9개 파일**: "PermissionLevel이 제거됨"이라는 기존 주석은 오진. `player.playerPermissionLevel`(stable 2.1.0+)로 실제 OP도 인식하고 기존 op/admin 태그도 유지. ⚠️ 이제 태그가 없는 OP(월드 호스트 포함)도 `allowBlock`/`denyBlock`/`setDenyBlock` 제한에서 제외됨
- 🧪 검증: 83개 파일 문법 검사, 베타/stable 타입 체크, `.d.ts` 표기 기반 early/restricted 스캔, 제약을 재현한 스텁으로 전체 로드 테스트. 실제 게임 내 테스트는 하지 않음
- 📚 근거: learn.microsoft.com/minecraft/creator — documents/scripting/execution-privilege, scriptapi/minecraft/server/changelog, .../worldafterevents, .../playerpermissionlevel, commands/commands/clear

**2026-10-31 (최신 레퍼런스 재검증 — @minecraft/server 2.11.0 / server-ui 2.3.0, 게임 1.26.60 기준)**:
- 🔍 공식 체인지로그(MicrosoftDocs/minecraft-creator 원본 마크다운, 2026-10-28 갱신본) 확인: `@minecraft/server` **2.10.0·2.11.0**, `@minecraft/server-ui` **2.2.0·2.3.0**은 전부 추가만 있음(제거·시그니처 변경 없음). 베타 2.13.0-beta(1.26.70 프리뷰)에서도 `chatSend`는 여전히 베타 전용
- 🔴 **CRITICAL: manifest 베타 버전이 무효 상태였음** — 게임은 현재 베타 번호 하나만 허용하며 구 번호는 자동 승격되지 않음. 2026-07-14 콘텐츠 로그에 `requested invalid version [2.6.0-beta] ... Current [beta] version is [2.9.0-beta]` / `failed to create context`가 실제로 찍혀 있었음 → 2026-07-14에 "되돌린" `2.5.0-beta`/`2.1.0-beta`도 같은 이유로 팩 전체 로드 실패 상태였을 것으로 판단(이전 기록의 "되돌림으로 해결" 판단 정정)
  - 저장소·배포 폴더 manifest 모두 `@minecraft/server: 2.12.0-beta`, `@minecraft/server-ui: 2.4.0-beta`로 갱신 (npm `beta` dist-tag `2.12.0-beta.1.26.6x-stable` / `2.4.0-beta.1.26.6x-stable`, 설치된 게임 버전 1.26.6005.0과 일치)
  - ⚠️ **게임 내 재테스트 필요** (manifest 변경이므로 마인크래프트 완전 재시작 후 확인)
- 🧪 **정적 검증 도입**: 1.26.60 베타 타입 정의(npm)로 전체 83개 파일 `tsc --checkJs` + beforeEvents/커스텀 명령어 콜백 내부 상태 변경 호출 AST 스캔
- ✅ 발견·수정한 버그 5건:
  - `advancedCouponManagementSystem.js`: `system.run` 안에서 설정한 `rewardSuccess`를 밖에서 즉시 확인 → 항상 false라 사용 기록이 저장되지 않아 **같은 쿠폰 무한 재사용 가능**. 성공 판정·기록 저장·안내 메시지를 콜백 안으로 이동
  - `serverTransferSystem.js`: `transferPlayer(player, ip, port)` 구식 3-인자 → `transferPlayer(player, { hostname, port })`
  - `survivalInstinct.js`: 존재하지 않는 `health.maxValue` → `health.effectiveMax`
  - `customEnchantmentSystem.js`(회피 인챈트): `afterEvents.entityHurt`에서 `event.cancel = true`는 효과 없음 → 받은 데미지만큼 체력 복구로 대체
  - `quest.js`: 몹이 플레이어를 때려도 `entityHitEntity` 처리 → 몹에 `sendMessage`가 없어 TypeError. 때린 쪽도 플레이어일 때만 처리
- 📊 stable 타입(2.11.0)으로 돌린 결과, 베타 전용 API 의존 파일은 43개(`chatSend` 43개, `beforeEvents.playerPlaceBlock` 5개: allowBlock, BlockProtector, denyBlock, setDenyBlock, shulkerBoxShop). 나머지 40개는 stable manifest로도 동작 가능
- 📚 근거: learn.microsoft.com/minecraft/creator/documents/scripting/versioning ("-beta modules will increment their version number ... without having an automatic upgrade"), 각 모듈 changelog.md, npm registry dist-tags

**2026-08-10 (최신 레퍼런스 재검증 — @minecraft/server 2.9.0 / server-ui 2.1.0 기준)**:
- 🔍 공식 체인지로그(MicrosoftDocs/minecraft-creator 원본 마크다운) 전체 확인 결과:
  - `@minecraft/server` **2.6.0 → 2.9.0(현재 최신 stable)은 전부 추가만 있고 제거·시그니처 변경·deprecation 없음** → 기존 2.x 마이그레이션(applyKnockback, selectedSlotIndex, isValid 등)이 최신 기준으로도 유효함
  - 2.0.0 제거 API 잔재 전수 재확인: `MinecraftDimensionTypes`, `getBlocks()`, `world.playSound`, `itemUseOn`, `worldInitialize`, `runCommandAsync` 등 사용처 0건
- 🔴 **새로 발견: `@minecraft/server-ui` 2.0.0에서 ModalFormData 시그니처 변경** — 기본값류 위치 인자가 옵션 객체로 대체됨. 구식 위치 인자를 쓰던 11곳 수정:
  - `slider(label, min, max, 1)` → `slider(label, min, max, { valueStep: 1 })`: `npcUiStore.js`, `UIStore.js`, `UIStoreSellBuy.js`(2곳), `customEnchantmentSystem.js`
  - `textField(label, placeholder, "기본값")` → `textField(label, placeholder, { defaultValue: "기본값" })`: `guildManager.js`(4곳), `guildManager_2.js`(4곳)
  - `toggle`은 이미 옵션 객체 형태(`{ defaultValue: false }`)로 되어 있어 수정 불필요, `dropdown`은 전부 2-인자라 영향 없음
- ✅ `chatCommand.js` stable 재작성본(커스텀 슬래시 명령어 방식) 문법 검증 완료 (지난 세션에서 검증이 중단됐던 건)
- 📚 검증 방법: Microsoft Learn MCP가 미인증 상태라 동일 원문인 GitHub `MicrosoftDocs/minecraft-creator` 원본 마크다운을 fetch하여 moniker 마커 포함 전체 페이지 확인

**2026-07-14 (최신 문법 재검토 및 수정)**:
- ✅ **applyKnockback 구식 4-인자 시그니처 수정** (2.0.0에서 `applyKnockback({x, z}, 수직강도)`로 변경됨)
  - `knockbackItem.js` (1곳), `customEnchantmentSystem.js` (5곳)
  - `cooldownCustomItem.js`, `dashSkillItem.js`, `dashSkillItemCooltime.js`는 이미 새 시그니처 사용 중이었음
- ✅ **player.selectedSlot → selectedSlotIndex 이름 변경 반영**
  - `selectSlot.js` (1곳), `itemEnhancement.js` (2곳)
- ✅ **block.isValid() 메서드 호출 → isValid 프로퍼티로 수정** (2.0.0에서 프로퍼티로 변경됨)
  - `interactiveBlockMenuSystem.js` (1곳)
- ✅ **읽기 전용 컨텍스트에서 runCommand 직접 호출 수정**
  - `itemEnhancement.js`: `beforeEvents.chatSend` 핸들러 본문을 `system.run()`으로 감쌈
- ✅ **Issue #7 오진 정정**: `system.beforeEvents.startup`은 제거된 API가 아니라 2.0.0에서 추가된 커스텀 명령어 등록 정식 API임 — `figureMaker.js`는 수정 불필요
- 📚 검증 기준: learn.microsoft.com 공식 Script API 레퍼런스 (Entity.applyKnockback, Entity.isValid, v2 마이그레이션 가이드)
- ✅ **manifest.json 종속성 업데이트**
  - `@minecraft/server`: `2.5.0-beta` → `2.8.0` (stable로 승격, 사용자 확인 후 적용 — 재테스트 필요)
  - `@minecraft/server-ui`: `2.1.0-beta` → `2.1.0` (stable로 승격, 버전 번호 동일하여 안전)
  - `@minecraft/server-gametest`(1.0.0-beta)는 코드에서 미사용이지만 사용자 요청에 따라 유지
  - `@minecraft/server-admin`(1.0.0-beta)은 `serverTransferSystem.js`에서 사용 중이라 유지 (stable 버전 아직 없음)
  - ⚠️ **재테스트 필요**: `@minecraft/server` 2.8.0 승격으로 beta 전용 API(특히 `figureMaker.js`의 커스텀 명령어 등록)가 정상 동작하는지 실제 게임에서 확인 필요

**2026-07-14 (beforeEvents 읽기 전용 모드 위반 전수 수정)**:
- 🔍 `breakBlock.js`에서 시작된 조사에서 같은 버그 패턴(beforeEvents 콜백 안에서 system.run 없이 runCommand/setDynamicProperty 등 직접 호출 → restricted-execution 예외로 기능이 조용히 죽음)이 18개 파일에서 추가로 발견됨
- ✅ **핵심 기능이 완전히 죽어있던 파일** (system.run으로 래핑하여 수정): `breakBlock.js`(액션바 알림/다이아 카운터), `teamChat.js`(팀 설정), `BlockProtector.js`(영역 지정/삭제), `customEnchantmentSystem.js`(커스텀 인챈트 5종 + Gigantic 채굴 효과), `itemEnhancementlore.js`(`!아이템강화`), `PvPtomb.js`/`PvPtomb_autoRespawn.js`/`PvPtomb_2.js`(`!부활`)
- ✅ **조용히 저장 실패하던 파일** (system.run으로 래핑): `secureBarrel.js`/`secureChest.js`(잠금 데이터), `locationManager.js`/`tpManager.js`(저장 위치), `setDenyBlock.js`(금지 영역), `shulkerBoxShop.js`(상자등록/삭제), `uiInventoryShopSystem.js`/`uiInventoryShopSystemScoreboard.js`(상점초기화), `rank_byChat.js`(칭호), `welcomemute.js`/`welcomemessage.js`(resetplayer), `playerEnhancement.js`(현타 초기화 레벨 저장), `LetterOfReturn.js`(귀환서 소모), `noWalling.js`(채팅 속도 제한/중복 감지), `warpSystem.js`(쿨타임 안내)
- 📚 근거: learn.microsoft.com execution-privilege.md — beforeEvents/커스텀 명령어 콜백은 restricted execution이며, runCommand 등 world-mutating API는 이 모드에서 호출 시 예외를 던짐. system.run()으로 감싸면 같은 틱 뒤쪽에서 일반 실행 모드로 지연 실행됨

**2026-07-14 (긴급 회귀 수정: manifest.json beta 버전 되돌림)**:
- 🔴 **CRITICAL 회귀 발견 및 수정**: 이전에 `@minecraft/server`를 `2.5.0-beta` → `2.8.0`(stable)로, `@minecraft/server-ui`를 `2.1.0-beta` → `2.1.0`(stable)로 올린 것이 원인이 되어 `breakBlock.js` 로드 시 `TypeError: cannot read property 'subscribe' of undefined` (world.afterEvents.chatSend) 발생
- 원인: `chatSend`(beforeEvents/afterEvents 모두)는 공식 문서상 "pre-release" beta-track API로, manifest.json의 모듈 버전에 `-beta` 접미사가 있어야만 (그리고 월드의 "Beta APIs" 실험 기능이 켜져 있어야만) 런타임에 노출됨. stable 버전 문자열로는 이런 pre-release API들이 통째로 빠짐
- 영향 범위: `chatSend`를 사용하는 이 애드온의 거의 모든 채팅 명령어 시스템(teamChat, BlockProtector, itemEnhancement(lore), PvPtomb 3종, rank_byChat, welcomemute/welcomemessage, warpSystem, tpManager, locationManager, setDenyBlock, shulkerBoxShop, uiInventoryShopSystem 2종, noWalling, secureBarrel/secureChest, guildManager 등 40개 이상 파일)이 전부 로드 실패했을 것으로 추정됨
- ✅ 수정: `manifest.json`을 원래의 `@minecraft/server: "2.5.0-beta"`, `@minecraft/server-ui: "2.1.0-beta"`로 되돌림
- 📚 근거: learn.microsoft.com Update1.20.50.md/versioning.md — "Beta APIs are still under development and require the Beta API experimental flag to be enabled. When using beta APIs, ensure your manifest.json references are updated to the -beta version."
- ⚠️ **교훈**: beta-track 의존성은 사용 중인 API가 stable로 완전히 승격되었는지 개별 확인 없이는 stable 버전으로 올리면 안 됨

**2026-01-03 (오전)**:
- ✅ Issue #1-6 모두 완료
- ✅ 총 12개 파일 수정
- ✅ 모든 높은/중간 우선순위 항목 해결
- 📋 낮은 우선순위 항목(#7-8)은 선택사항으로 분류

**2026-01-03 (오후 - 전체 재검토)**:
- 🔍 Claude Skills 최신 레퍼런스 기반 전체 파일 재검토 완료
- 🆕 새로운 이슈 13개 발견 (Issues #7-19)
  - 🔴 CRITICAL 이슈 2개: system.beforeEvents.startup, player.isOp()
  - 🔴 HIGH 이슈 4개: isFirstEvent, 명령어 검증 누락, Dynamic Property 크기, Interval 누수
  - 🟡 MEDIUM 이슈 5개: 네임스페이스, runCommand 과다, 타입 검증, null 체크, isValid()
  - 🟢 LOW 이슈 2개: 에러 로깅, Map 크기 제한
- 📊 총 90+ 파일이 영향받는 것으로 확인
- ⚠️ 즉시 수정이 필요한 CRITICAL 이슈 발견 (스크립트 로드 실패 가능)

**검토 방법**:
- Explore 에이전트를 통한 전체 scriptAPI 폴더 심층 분석
- Claude Skills의 Script API 2.5.0-beta 최신 레퍼런스 참조
- 각 파일별 라인 단위 검토 및 문제점 식별

**리포트 작성**: Claude Code
**검토 기준**: Script API 2.5.0-beta 공식 문서 및 모범 사례
