import { callEdran, knowsEdran } from "@/content/kilnsGuard";
import { applyCast } from "@/content/cast";
import type { GameState } from "./types";

export function buildRecap(state: GameState): string[] {
  const seen = (id: string) => state.visited.includes(id);
  const has = (id: string) => state.flags.includes(id);
  const paragraphs: string[] = [];
  const remember = (text: string) => paragraphs.push(applyCast(knowsEdran(state) ? callEdran(text) : text));

  if (seen("finale_end")) {
    if (has("vael_killed")) {
      remember(has("vael_human")
        ? "{vael} остана човек. Уби го пред очите на онези, които вярваха, че ще ги надживее."
        : "Силата, която {vael} успя да вземе, угасна с него. Хората в кръга започнаха да си помагат един на друг да станат.");
    } else if (has("vael_spared")) {
      remember("Остави {vael} жив. Отведоха го {v_varden} {varden}. Болните пак го чакаха пред портата, но той вече не можеше да ги излекува.");
    } else if (has("spirit_kept")) {
      remember(!seen("vael")
        ? "Отдръпна се от пътя на {vael} и остана жив. Силата си тръгна с него."
        : "Издърпаха те от кръга. Когато се отдалечи от ковчега, видя, че {vael} още е на крака. Силата остана у него.");
    }
    if (has("brenor_freed")) {
      remember(has("brenor_refused")
        ? "При портата те чакаше {brenor}. Този път сам беше казал „не“."
        : "При портата {brenor} ти протегна ръка. Ти я пое.");
    } else if (has("brenor_refused")) {
      remember("Беше оставил резето вдигнато. Когато се върна при стълбите, {brenor} изкачваше последните стъпала сам.");
    } else if (has("brenor_inside")) {
      if (has("seal_delayed") || (has("edran_cut") && !has("rite_open"))) {
        remember(has("brenor_reached")
          ? "Слезе при {brenor}. Резето още беше вдигнато, както го остави, а чашата така и не беше стигнала до него."
          : "Повика {brenor} през решетката и чу гласа му. Беше жив. Никой не бе стигнал до него.");
      } else if (has("rite_open")) {
        remember("Двама войници крепяха {brenor} при изхода. Насила му бяха дали да пие. Последното, което помнеше, беше как се отмества капакът.");
      } else if (has("rite_failed")) {
        remember("Един от войниците ти каза, че откакто насила дали на {brenor} да пие, не е продумал.");
      }
    }
    return paragraphs;
  }

  if (has("brenor_freed")) {
    remember("Измъкна {brenor} от конвоя. Ребрата още го болят.");
    if (has("know_father")) {
      remember("От него научи какво е подозирал баща ти. Връзката между болния и човека, който го е спасил, може да се прекъсне през лечителя.");
    } else if (has("know_draught")) {
      remember("{brenor} ти разказа за сладката отвара. Изпиеш ли я, чуждата воля ти се струва твоя.");
    } else if (seen("brenor_board")) {
      remember("Вече знаеш защо се е качил сам в каруцата. Страхувал се е, че ще отведат хората му без него.");
    }
    if (seen("land_fork") && !seen("seat_entry")) {
      remember("Тръгвате двамата към седалището, за да попречите да отворят ковчега. Началникът ще чака под долната врата.");
    }
  } else if (seen("bank_after")) {
    remember("Лодката с ковчега ви се изплъзна. На брега {alden} преброи хората си. И шестимата бяха живи.");
  } else if (seen("boat_captive_ambush")) {
    remember("При засадата успя да прережеш въжето около китките си и да скочиш от лодката. Ковчегът стигна до седалището преди теб.");
  } else if (seen("land_fail") || seen("cell_land_late")) {
    remember("Не успя да спреш конвоя. Отведоха {brenor} през долната врата на седалището.");
  } else if (seen("land_marten")) {
    remember("Хората от {varden} те настигнаха по следите на конвоя. Началникът ти каза, че е намерил {orven} мъртъв при пещите.");
  } else if (seen("kilns_low_building")) {
    remember("Остави лодката при рампата и тръгна след каруците. През решетките на едната видя {brenor} с ръка на ребрата.");
  } else if (seen("kilns_boat") || seen("kilns_path")) {
    remember("Когато лодката с ковчега потегли, {orven} остана да лежи на рампата.");
    if (seen("path_plan") || seen("path_plan_early")) {
      remember("Със сержанта и хората му решихте да пресрещнете лодката на реката.");
    } else if (seen("kilns_path")) {
      remember("Тръгна след нея по брега. На завоите я губеше от поглед.");
    } else {
      remember("Ти се промъкна на борда и се скри под платнището.");
    }
  } else if (seen("cell_murder")) {
    remember("Когато разпитът свърши, {malek} прободе {orven} на прага на килията ти.");
  } else if (seen("cell_yard")) {
    remember("Докато сваляха каменния ковчег към лодката, успя да избиеш резето на килията и да се измъкнеш.");
  } else if (seen("kilns_watch")) {
    remember("Остави каруците с пленниците да заминат и остана при пещите. Дочака да видиш какво ще натоварят на лодката. Беше каменен ковчег.");
  } else if (seen("kilns")) {
    remember("Следите те доведоха до пещите. На брега приготвят лодка, а каруците с пленниците ще поемат по суша.");
  } else if (["a3b_kilns", "b1a_cell", "b2b_cell", "c2c_cell"].some(seen)) {
    remember("Тръгна да търсиш {brenor}, а сам попадна в плен. Сега между теб и двора има една заключена врата.");
  } else if (seen("prologue_equipment") || state.selectedRoute || has("brenor_seen_bound")) {
    remember("Раненият вестоносец донесе {v_varden} {varden} закопчалката на {brenor}. Видял го е жив сред пленниците, когато ги извеждали от Северния пост.");
    if (state.selectedRoute === "a") remember("Избра стария горски път. Там вестоносецът е видял двете каруци.");
    if (state.selectedRoute === "b") remember("Пое към старата мелница. Там {orven} се е срещнал с двамата мъже в сиви плащове.");
    if (state.selectedRoute === "c") remember("Пое към Северния пост с надеждата да намериш още някого жив.");
  }

  if (!paragraphs.length && state.questItems.includes("brenor_clasp")) {
    remember("Във вързопа на ранения позна закопчалката на {brenor}. Ти сам остави трите резки по ръба ѝ още като момче.");
  }
  if (has("deren_with") && !seen("seat_entry")) remember("{deren} тръгна с теб.");

  if (seen("seat_entry")) {
    if (has("brenor_freed") && !seen("rite")) {
      remember(has("goat_path")
        ? "Промъкнахте се през страничната врата след жената с котлето. {brenor} остана да пази на завоя, а ти продължи към двора."
        : "Подпрян на рамото ти, {brenor} мина с теб под арката сред хората от долината. Остави го да пази на завоя.");
    } else if (has("brenor_reached")) {
      remember("{brenor} не можа да се изправи. Остави го при войниците му и притвори вратата, без да спуснеш резето.");
    } else if (has("brenor_inside") && !has("brenor_freed")) {
      remember("Под двора на седалището чу позната кашлица. Зад решетките е {brenor}.");
    }
    if (has("order_known")) remember("В сандъка намери заповедта да убият баща ти. На листа нямаше нито дума за дете.");
    else if (seen("seat_side")) remember("{deren} ти показа прохода под двора и остана да чака при нишата.");
    else if (seen("edrian_left")) {
      remember(has("edran_wounded")
        ? "През нощта излезе с меч срещу мъжа с белите ръкавици. Рани го, но се наложи да се скриеш до сутринта."
        : "През нощта излезе с меч срещу мъжа с белите ръкавици. Наложи се да се скриеш до сутринта.");
    }
    else if (seen("seat_seal_done")) remember("Премести една резка в печата и хората при ковчега изгубиха часове.");
    else if (!seen("rite") && !seen("edrian")) remember("В двора двама мъже режат печата на ковчега. До обреда остава една нощ.");
  }

  if (seen("finale_stance")) {
    remember(has("vael_human")
      ? "Светлината се върна. {vael} стои пред теб с празни ръце. Остана си човек."
      : "Затъмнението отмина. {vael} успя да вземе от силата на светеца. Сега стои между теб и ковчега.");
  } else if (has("brenor_refused")) {
    remember(has("brenor_freed")
      ? "Пред очите ти {brenor} вдигна чашата до устните си, после изля отварата върху плочите."
      : "Изпод решетката чу как {brenor} отказа да пие. Чашата се разби в камъка.");
  } else if (seen("rite")) {
    remember(has("brenor_freed")
      ? "На разсъмване с {brenor} се смесихте с хората в двора. Когато слънцето потъмня, той беше на крачка зад теб."
      : "Небето потъмня посред ден. В двора позна гласа, който навремето чу от скривалището. Принадлежи на Радмир.");
  }
  return paragraphs.slice(-4);
}
