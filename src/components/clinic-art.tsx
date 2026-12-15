export function ClinicArt() {
  return (
    <svg viewBox="0 0 500 315" className="w-full" aria-hidden="true">
      <circle cx="354" cy="105" r="74" fill="#e8ce91" />
      <path fill="#397e76" d="M0 147Q59 99 160 161T346 158T500 115V315H0Z" />
      <path fill="#549989" d="M0 186Q84 122 220 205T500 161V315H0Z" />
      <path fill="#add6c3" d="M0 257Q170 226 500 248V315H0Z" />
      <path d="M196 252L135 315H345L276 252" fill="#eef1dd" />
      <path d="M86 161H401V255H86Z" fill="#e5ecdb" />
      <path d="M401 161L432 176V255H401" fill="#8fbdb1" />
      <path d="M80 156H407V167H80Z" fill="#113f42" />
      <path d="M159 94H310L342 116V255H159Z" fill="#94bdaf" />
      <path d="M159 94H310V255H159Z" fill="#fff9e9" />
      <path d="M151 88H317V99H151Z" fill="#113f42" />
      <path d="M235 116V153M216 134H254" stroke="#0f766e" strokeWidth="13" />
      <path fill="#24595b" d="M193 181H277V255H193Z" />
      <path stroke="#8ac2b6" strokeWidth="3" d="M235 183V255M195 200H275" />
      <path fill="#103d42" d="M178 171H292V185H178Z" />
      {[101, 126, 355, 380].map((x) => (
        <rect key={x} x={x} y="186" width="17" height="43" fill="#35716e" />
      ))}
      {[36, 73, 144, 340, 434, 476].map((x, i) => (
        <g key={x}>
          <ellipse
            cx={x}
            cy={202 + (i % 3) * 13}
            rx={22 - (i % 3) * 3}
            ry={62 - (i % 3) * 14}
            fill={i % 2 ? "#20665d" : "#124d4a"}
          />
          <path d={"M" + x + " 207v68"} stroke="#103d42" strokeWidth="4" />
        </g>
      ))}
      <path
        fill="#508e73"
        d="M0 274Q74 255 166 283L124 315H0ZM500 269Q428 258 318 279L364 315H500Z"
      />
      <path
        d="M76 73q9-3 16 6 4-10 14-11m15-22q9-2 14 5 4-8 12-9"
        fill="none"
        stroke="#d8eee5"
        strokeWidth="2"
      />
    </svg>
  );
}
