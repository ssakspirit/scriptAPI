/**
 * NPC UI Store System - NPC 상점 시스템
 *
 * [ 기능 설명 ]
 * - NPC와 상호작용하면 상점 UI가 열립니다.
 * - 플레이어는 에메랄드를 사용하여 아이템을 구매할 수 있습니다.
 * - 구매 수량을 슬라이더로 조절할 수 있습니다.
 *
 * [ 사용 방법 ]
 * 1. "상점"이라는 이름을 가진 NPC를 소환합니다.
 *    명령어: /summon npc "상점"
 *    주의: NPC를 소환한 후 이름을 변경하면 작동하지 않습니다.
 *
 * 2. NPC를 클릭하면 상점 UI가 열립니다.
 *
 * 3. 구매할 아이템을 선택하고 수량을 설정합니다.
 *
 * 4. 에메랄드가 충분하면 아이템이 지급되고 에메랄드가 차감됩니다.
 *
 * [ 상품 목록 ]
 * - 황금사과: 에메랄드 3개
 * - 감자: 에메랄드 2개
 * - 당근: 에메랄드 1개
 *
 * [ 상품 추가/수정 방법 ]
 * 1. shopForm 함수의 itemList 배열에 아이템 추가 (29번째 줄)
 * 2. getPrice 함수에 가격 설정 추가 (51-61번째 줄)
 * 3. getItemEn 함수에 영문 아이템 ID 추가 (82-92번째 줄)
 *
 * [ 주의사항 ]
 * - NPC는 반드시 summon 명령어로 이름과 함께 생성해야 합니다.
 * - 에메랄드가 부족하면 구매가 되지 않습니다.
 */

import { world, system } from '@minecraft/server'; // 서버와 시스템 기능을 사용하기 위해 모듈을 가져옴
import { ActionFormData, ModalFormData } from "@minecraft/server-ui"; // UI 폼을 만들기 위해 필요한 모듈 가져옴

// NPC 상호작용 이벤트 처리
world.beforeEvents.playerInteractWithEntity.subscribe((ev) => {
    const player = ev.player;
    const target = ev.target;

    // NPC와 상호작용하고, NPC의 이름이 '상점'인 경우
    if (target.typeId === "minecraft:npc" && target.nameTag === "상점") {
        ev.cancel = true; // 기본 NPC 대화창이 열리지 않도록 취소  
        //npc의 이름을 정하기 위해서는 summon npc <이름>으로 추가해야함.  npc를 그냥 소환하고 이름을 바꿔선 안됨.
        
        // 약간의 지연 후 상점 UI 표시
        system.runTimeout(() => {
            try {
                shopForm(player);
            } catch (error) {
                console.warn("상점 열기 실패:", error);
                player.sendMessage("§c상점을 여는 중 오류가 발생했습니다.");
            }
        });
    }
});

// 아이템 선택 UI 보여주기
export function shopForm(player) {
    const formData = new ActionFormData();
    const itemList = ["황금사과(가격: 3)", "감자(가격: 2)", "당근(가격: 1)"]; //<------------------이 부분 추가하거나 수정하기

    formData.title('상점').body('구매하실 물건을 선택해주세요.');

    itemList.forEach((item) => {
        formData.button(item);
    });

    formData.show(player).then(response => {
        if (response.canceled) {
            return;
        } else {
            let selectedItem = itemList[response.selection];
            let price = getPrice(selectedItem); // 선택된 아이템에 따른 가격 가져오기
            buyForm(player, selectedItem, price); // 가격 정보를 buyForm 함수에 전달
        }
    }).catch(error => {
        console.warn("상점 UI 표시 실패:", error);
        player.sendMessage("§c상점을 여는 중 오류가 발생했습니다.");
    });
}

// 선택된 아이템에 따라 가격 가져오기 //<------------------이 부분 추가하거나 수정하기
function getPrice(item) {
    if (item === "황금사과(가격: 3)") {
        return 3; // 가격
    } else if (item === "감자(가격: 2)") {
        return 2; // 가격
    } else if (item === "당근(가격: 1)") {
        return 1; // 가격
    }
    return 0; // 기본적으로 가격을 0으로 설정
}

// 구매 UI 보여주기 
export function buyForm(player, item, price) {
    const formData = new ModalFormData();
    let item_en = getItemEn(item); // 선택된 아이템에 따른 영문 아이템 ID 가져오기

    formData.title(`${item} 구매`);
    // server-ui 2.0+: slider 4번째 인자는 숫자(valueStep)가 아니라 옵션 객체
    formData.slider(`구매하실려는 ${item}의 수량을 설정하세요.`, 1, 10, { valueStep: 1 });

    formData.show(player).then(({ canceled, formValues }) => {
        // 창을 닫으면 formValues가 undefined이므로 여기서 종료
        if (canceled) return;
        const quantity = formValues[0];
        const totalPrice = quantity * price;

        player.runCommand(`give @s[hasitem={item=emerald, quantity=${totalPrice}..}] ${item_en} ${quantity}`);
        player.runCommand(`title @s[hasitem={item=emerald, quantity=${totalPrice}..}] actionbar ${item}을(를) 구매했습니다`);
        player.runCommand(`clear @s[hasitem={item=emerald, quantity=${totalPrice}..}] minecraft:emerald 0 ${totalPrice}`);
    });
}


// 선택된 아이템에 따른 영문 아이템 ID 가져오기 //<------------------이 부분 추가하거나 수정하기
function getItemEn(item) {
    if (item === "황금사과(가격: 3)") {
        return "golden_apple";
    } else if (item === "감자(가격: 2)") {
        return "potato";
    } else if (item === "당근(가격: 1)") {
        return "carrot";
    }
    return ""; // 기본적으로 아이템 ID를 빈 문자열로 설정
}
