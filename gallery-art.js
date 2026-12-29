// These illustrations contain only synthetic example text. Keep them
// independent of the active table, tool names and saved recipes.
import { qr } from "./label-paper.js";

const pictures = {
  teach:
    '<rect width="300" height="146" fill="#222642"/><g stroke="#404670"><path d="M0 22H300M0 124H300M33 0V146M267 0V146"/><path d="M124 73C154 73 136 35 180 35M124 73H180M124 73C154 73 136 111 180 111" stroke="#b7abff" fill="none" stroke-width="2"/></g><g class="artMono" font-size="15" fill="white" text-anchor="middle"><rect x="14" y="52" width="112" height="42" rx="8" fill="#5c54e8"/><text x="70" y="78">A2-03064</text><rect x="174" y="20" width="107" height="30" rx="6" fill="#41476a"/><text x="227" y="40">203064</text><rect x="169" y="57" width="117" height="32" rx="7" fill="#69e7c5"/><text x="219" y="78" fill="#113a3f">03064</text><path d="m254 73 4 4 9-9" fill="none" stroke="#113a3f" stroke-width="2.5"/><rect x="174" y="96" width="107" height="30" rx="6" fill="#41476a"/><text x="227" y="116">2</text></g>',
  review:
    '<rect width="300" height="146" fill="#232844"/><path d="M0 28H300M0 118H300M46 0V146M254 0V146" stroke="#383e60"/><circle cx="143" cy="74" r="89" fill="#2d3058"/><g transform="rotate(-7 93 72)"><rect x="26" y="32" width="139" height="85" rx="9" fill="#d6d8fc"/><rect x="36" y="43" width="119" height="15" rx="4" fill="#b6b8fc"/><path d="M39 67h108M39 79h108M39 103h108" stroke="#adb1dc" stroke-width="3"/><text class="artMono" x="39" y="96" font-size="13" fill="#444678">0102 Berlin</text></g><g transform="rotate(5 211 75)"><rect x="126" y="22" width="145" height="100" rx="10" fill="white"/><path d="M141 39h29M141 76h114M141 90h114M141 104h114" stroke="#cbd2ee" stroke-width="4" stroke-linecap="round"/><rect x="135" y="47" width="128" height="21" rx="5" fill="#bbf4df"/><text class="artMono" x="141" y="62" font-size="13" fill="#0a6556">0102 Vienna</text><path d="M241 57l4 4 7-8" stroke="#078270" stroke-width="2.5" fill="none" stroke-linecap="round"/></g><circle cx="127" cy="83" r="16" fill="#5950ed"/><path d="M119 83h16m-6-6 6 6-6 6" fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>',
  badges:
    '<rect width="300" height="146" fill="#dedfff"/><circle cx="12" cy="0" r="115" fill="#cbc7fb"/><path d="M228 0 300 68V0" fill="#b5b6ff"/><g transform="rotate(-7 150 69)"><rect x="55" y="12" width="193" height="124" rx="7" fill="#a5a1dd"/><rect x="52" y="8" width="193" height="124" rx="7" fill="white"/><path d="M59 8H238Q245 8 245 15V36H52V15Q52 8 59 8" fill="#4c47d4"/><text x="64" y="26" font-size="9" letter-spacing="1.1" fill="white">VISITOR  /  01</text><path d="M188 17 Q214 30 245 11 Q221 35 188 21Z" fill="#ccc9ff"/><text x="64" y="68" font-size="18" fill="#151d39">Maya Chen</text><text x="64" y="86" font-size="10" fill="#626e88">DESIGN · Taipei</text><path stroke="#dfdfed" d="M65 100H232"/><text x="64" y="120" fill="#524ccf" font-size="11" class="artMono">D-042</text><g class="tinyCode" transform="translate(176 43)"></g></g>',
  pieces:
    '<rect width="300" height="146" fill="#191f39"/><g stroke="#343c61" stroke-width=".8"><path d="M0 25H300M0 121H300M25 0V146M275 0V146"/></g><g class="artMono" font-size="22"><rect x="104" y="37" width="65" height="36" fill="#5954e6" rx="5"/><text x="68" y="63" fill="#ebebff">KR-0042-NAVY</text><path stroke="#b3b9ff" fill="none" stroke-width="2" d="M107 79V88Q107 96 115 96H161L155 90M161 96L155 102"/><text x="173" y="103" fill="#6ef6cc">0042</text></g>',
  messages:
    '<rect width="300" height="146" fill="#c9f1e8"/><g fill="#b5e6d9"><path d="M0 120L150 0H0ZM240 146L300 86V146Z"/></g><rect x="28" y="15" width="244" height="35" rx="9" fill="white"/><rect x="95" y="23" width="29" height="19" rx="2" fill="#ffe0a3"/><rect x="181" y="23" width="47" height="19" rx="2" fill="#a5eddd"/><text x="51" y="37" class="artMono" fill="#18274a" font-size="13">Order=001 | City=Seoul</text><path d="M150 53V66M145 61L150 66L155 61" stroke="#006753" stroke-width="2" fill="none"/><rect x="54" y="71" width="192" height="62" rx="7" fill="white"/><path d="M54 92H246M54 112H246M150 71V133" stroke="#ddede8"/><g fill="#15665c" font-size="11"><text x="71" y="85">Order</text><text x="164" y="85">City</text></g><g font-size="11" fill="#172039" class="artMono"><text x="71" y="106">001</text><text x="164" y="106">Seoul</text><text x="71" y="126">002</text><text x="164" y="126">Kyoto</text></g>',
  routes:
    '<rect width="300" height="146" fill="#fae1dd"/><circle cx="71" cy="74" r="57" fill="#fbd1cc"/><path d="M125 72C151 72 143 38 173 38M125 72C151 72 143 107 173 107" stroke="#ae4c5e" stroke-width="2" fill="none"/><rect x="27" y="53" width="97" height="39" rx="10" fill="#fff"/><rect x="173" y="19" width="97" height="39" rx="10" fill="#fff"/><rect x="173" y="87" width="97" height="39" rx="10" fill="#ac3653"/><g font-size="15" text-anchor="middle"><text x="75" y="78" fill="#9e3048">Seoul</text><text x="221" y="44" fill="#6d4051">Berlin</text><text x="227" y="112" fill="white">Paris</text></g><path d="M187 107L191 111L198 103" fill="none" stroke-width="2" stroke="white"/>',
  match:
    '<rect width="300" height="146" fill="#dceafb"/><path d="M0 20H300M0 126H300M20 0V146M280 0V146" stroke="#c1daf5"/><path d="M129 46C162 46 138 100 172 100M129 100C162 100 138 46 172 46" fill="none" stroke="#4976d9" stroke-width="2.5"/><g fill="white"><rect x="21" y="26" width="109" height="40" rx="9"/><rect x="21" y="80" width="109" height="40" rx="9"/><rect x="171" y="26" width="108" height="40" rx="9"/><rect x="171" y="80" width="108" height="40" rx="9"/></g><g fill="#4161c0"><circle cx="129" cy="46" r="4"/><circle cx="129" cy="100" r="4"/><circle cx="171" cy="46" r="4"/><circle cx="171" cy="100" r="4"/></g><g text-anchor="middle" fill="#284894" font-size="13"><text x="75" y="51">Order ID</text><text x="75" y="105">Destination</text><text x="224" y="51">Delivery City</text><text x="224" y="105">order_id</text></g>',
  duplicates:
    '<rect width="300" height="146" fill="#ffedc5"/><path d="M0 95L170 0H0M210 146L300 74V146" fill="#fce3ac"/><rect x="50" y="15" width="203" height="116" rx="10" fill="white"/><path fill="#ffead0" d="M50 48H253V76H50ZM50 102H253V117Q253 131 242 131H60Q50 131 50 120"/><g fill="#243053" font-size="13" class="artMono"><text x="68" y="36">A-017</text><text x="68" y="66" fill="#a24c0a">M-042</text><text x="68" y="93">C-199</text><text x="68" y="121" fill="#a24c0a">M-042</text></g><path stroke="#d9deea" stroke-width="6" d="M122 32H177M122 89H165"/><path stroke="#fba761" stroke-width="6" d="M122 62H191M122 117H191"/><circle cx="222" cy="90" r="26" fill="#fdc14f"/><path d="M222 78V93" stroke-width="5" stroke="#63390a" stroke-linecap="round"/><circle cx="222" cy="102" r="2.8" fill="#63390a"/>',
};
export function illustration(name) {
  const art = document.createElement("span");
  art.className = "tileArt";
  art.setAttribute("aria-hidden", "true");
  art.innerHTML =
    '<svg viewBox="0 0 300 146" preserveAspectRatio="xMidYMid meet">' +
    pictures[name] +
    "</svg>";
  art.style.backgroundColor = art.querySelector("rect").getAttribute("fill");
  if (name === "badges") {
    const code = qr("D-042");
    code.setAttribute("width", "58");
    code.setAttribute("height", "58");
    code.removeAttribute("class");
    art.querySelector(".tinyCode").append(code);
  }
  return art;
}
