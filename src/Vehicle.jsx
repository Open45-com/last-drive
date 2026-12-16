import React from 'react'

export default function Vehicle() {
  return (
    <svg className="vehicle" viewBox="0 0 430 155" aria-hidden="true">
      <defs>
        <linearGradient id="paint" x2="0" y2="1">
          <stop stopColor="#e0f1fe" />
          <stop offset=".22" stopColor="#9eb8ca" />
          <stop offset=".55" stopColor="#62849c" />
          <stop offset=".62" stopColor="#aec5d6" />
          <stop offset="1" stopColor="#355271" />
        </linearGradient>
        <linearGradient id="glass" x2=".8" y2="1">
          <stop stopColor="#41627a" />
          <stop offset=".6" stopColor="#132d45" />
          <stop offset="1" stopColor="#203c58" />
        </linearGradient>
      </defs>
      <ellipse cx="214" cy="131" rx="202" ry="8" fill="#081623" opacity=".55" />
      <path
        fill="url(#paint)"
        stroke="#c6e4ea"
        d="M16 107L22 77 13 65 40 63 99 34Q123 22 205 27Q235 28 254 40L305 68Q376 74 396 87L407 106 404 116 362 120Q361 75 329 75Q294 75 293 120H131Q130 77 97 77Q63 77 62 119L20 116Z"
      />
      <path
        fill="url(#glass)"
        stroke="#abc2cd"
        strokeWidth="2"
        d="M62 64L110 37Q124 31 159 31L169 65ZM177 31Q220 30 241 40L284 67 185 65Z"
      />
      <path
        fill="#1e364e"
        d="M239 33L256 39 308 67 293 67Z M14 66L65 63 51 69 26 70Z"
      />
      <path
        d="M35 78L291 73 385 86M132 111L284 107 300 83 141 101Z"
        fill="#335570"
        stroke="#d9f3ff"
        strokeWidth="1"
      />
      <path
        d="M172 68L174 115M282 69L287 79 279 114H138L127 84 106 70M149 75H163M256 75H269"
        fill="none"
        stroke="#274862"
      />
      <path
        d="M132 115L292 112 290 120H133M360 116L404 104 417 119 360 122M20 110L62 116 60 121 20 118Z"
        fill="#112835"
      />
      <path
        fill="#d6fc74"
        d="M350 82L393 87 399 94 368 91Z M137 115L279 112 269 115 138 117Z"
      />
      <path fill="#fb785c" d="M20 74L62 75 46 82 21 80Z" />
      <path fill="#182b40" d="M259 68Q258 55 278 61L282 69Z" />
      {[97, 328].map((x) => (
        <g key={x} transform={'translate(' + x + ' 106)'}>
          <circle r="31" fill="#091726" stroke="#526678" strokeWidth="2" />
          <circle r="22" fill="#1f394e" stroke="#b0c5d1" strokeWidth="2" />
          {Array.from({ length: 10 }, (_, i) => (
            <path
              key={i}
              transform={'rotate(' + i * 36 + ')'}
              d="M-2 0L-4 -20 1 -20 3 -6Z"
              fill="#7893a9"
            />
          ))}
          <circle r="6" fill="#122332" stroke="#ceddea" />
        </g>
      ))}
      <text
        x="207"
        y="95"
        fill="#f2f8fc"
        fontWeight="800"
        fontSize="16"
        fontStyle="italic"
      >
        01
      </text>
    </svg>
  )
}
