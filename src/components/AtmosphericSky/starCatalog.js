/**
 * 武汉看得到的 1151 颗亮星（亮于 4.8 等），按从亮到暗排列。
 * 来源：耶鲁亮星表第 5 版（Hoffleit & Warren, 1991），JSON 整理 brettonw/YaleBrightStarCatalog（MIT）；
 * 坐标已按岁差换算到 2027 年。每颗 6 字节：赤经 u16、赤纬 u16、星等 u8、色温 u8。
 */
const PACKED =
  'PUgvaBFiXUQINSlLV5gamz8wusYxt0Fkpzh1wUM3JjhgdESM6FFXh0xEjBHKLk/wZz+JilAi7NO2jFlSVDGOl1sqMLBTWl8iZo/t' +
  'b1//BVPDp2QyLfUTVmVc3NyJwGhfaWzUkGugnEq9VnD/z4WPLnQeors0S3T/DzoQiXT/Tzq3qHWgBDxQfnb/bexmPXig0Ilgz3lk' +
  'LVeQPHmNqyQLx3lESnad13kyWkxmWns/ncQeT3t4TpPxxXzwT7zTQnxKRUDsv31f+0ZJl35kRNpwL37/aV0NMn9iP0RxZn//IFFE' +
  'rX9iJGWEc38u4RaMoYAvx6rBpIDw/Roe/4FAHsqmWoH//QehZoEz0jxBfYL/vQGWqYKMqgzdsoIjDT5CcoL/zpYXTIIyVp5O6YMs' +
  'w7vWkYNYiPKFPYMcxCFkuoSMTX6ClIRcpocoOoVidNlguYY/mWESQocsegee0IcyRTuZf4f/XqbdpYdkgb85yYcqI1b/Roj/UxZi' +
  'vIgu4wFW1IlIHI/qzYli5rMpT4kvEJLEM4r/G51xPIr/85vgQ4r/Aqu4X4r/8nX6z4xi6AQLRIwyFug4jowvN715SI3/PPYlqI0g' +
  'c7eXaY5fJ38mzI5kauMs2Y5SJE8/Vo7Ivd10sI8yYAqO1o//avbVlZB4FGSZMZD/qCD3hZEi15SPPJL/GHj6nJJaibHlcJL/XTut' +
  'ZpNLDoPWZpOMvIGmN5P/b8uPVZNfem4GnJQwSKOEcpSMR0DstJRk6au6Y5T/pRTHnZRYjjyPT5SgXYaDXpU3GqgEiZUvkg/d1ZZY' +
  'nZT6mZY8DqCAQpb/HDU6r5YuMHODOZY3ILvuSpb/4k0rS5Yuip1YppYyCcSZVZYuHtMwj5cud62mepgj/65m15g0mY6WS5hfpZ4H' +
  'aZhc3jued5n/PrB7npk1TL16hpkvkaZTRZn/9zbQeJlc2rpbypk684I7LJr/4VZSXZpCMLLfrJo8RMXfW5owWLHLV5r/mgLOlZv/' +
  'S4thj5s0jzqBYps37Sl0rZv/Orr+MJsuuihmopygz9JHwJx4n+g+aZxYX0T/n5weIFFErZxfnCoCuZz/wKrAWpz/ua6DW5z/r8wq' +
  'YpxIwU+1i52ML4pJtp1k3OU/eJ08NCE+zJ40/0j4N54wiPIuq546iirlbJ4jj4VMaJ54XbsKOZ7/8Ou7f586G0izo580bGiioZ87' +
  'BzZhvqBLV8G8VKAy2cvGk6BkURfwsaBYUDwWnqDcDIKdX6AvSo7YXqA0+ScVxKDIUXcTv6Aw3+kKS6CMy0M5VaH/Z0sLXqHwOptQ' +
  'tqFSIL7rRqFIBBnwe6EYx5NnQ6H/627TuqIjrqMG5qJc5cxL4KIzNrTTSaP/UtDYp6MuVtkZa6M/b19OiKQzuXPEaKQvdcO7S6Qe' +
  'WNzgPKQykD4jTaQvCWS/sKQosmW3LqQqKqD3Q6T/fLVQMKQuMGAsxKRSM7hIo6RcLLhOtKUu1DaxuqXw3EaIQqWMK2ZSyaVC6LZp' +
  '3aW0asinWaWMyTP3iaZCgjY7YKYqJbVGjaYvgOIlq6Y0hb5OS6cvh/yf7qcwHaQNRqf/ltfyfqd4J+WF5Kf/3x/URqhaLa48eagz' +
  'qMqLrqh4BFBVQqgqCcTle6gyQAcZrKku0DDLMalkvZbeWakvirlpXKn/ovS0aalc70L+n6keAaHlW6keiaS606kv9gvCPao02Tf+' +
  'aKp4+oLl0KpcMsy1WKow1rd1QqtGolOLXKs2HXi7latfQLrJL6v/F8AZcqsyw+z20qsw7TmffKz/UkhMkqxEHFs51qw3cM+BhKxG' +
  'FJH0fqxcXKROQKz/sBS92qzw5138iKw3IYqfhKweOiFit6wdCTCnlq1SRvKbj62M6w+XQq0jYRRBqq1CwZOFRK3/iKLCNa00AatI' +
  'Sa3/yL1pp603et0W2K4yAwlv0q4+E2L6K67/5m0coa5LB8wdea54bwy5ca4w/m3XvK5fFMl+r66MSB3DhK9cDiveka/wKks2WK8o' +
  '4lSLNK/w8qI9r680UtXTm68j4Hjbrq8uJ7hslK8cyfMxo680lfM4N7BcvBKGabA0hqBLubA0JsWmPrDwjMoJYrAwh1jxjLEskmfk' +
  'jbFCO2yml7Fkq/Na3rEyCTBcm7EziE4wn7FIEqkBe7FkdLJIt7E1uOwBibFf6yc8crEy2DsmjrH/R2o1MrHIcHt6UrE1SrwUarFL' +
  '5j3uarJcF5lSPrL/swOpc7IwcBjqNrKMBy4GULJ4A3nFarI0LqRKTLIquBFaxbIu21KaorI0S7TeSbL/pcN157JAzthHbrI0KE5z' +
  'l7NcMpsGq7Mu36bcV7MuLQ+PdLMyqyT5jLM2sjhOdrPIcD0WYLNCs0lAsLNc+GDpwrNipmVHRrNG4lLoSbQvyGw9brQyl35LgrQ+' +
  'hRAFlrQ1olyYNLTwtbSxQ7Qs5fVnvLS0gR7tprSMBilSorSMO9zklLREdS5QlrUyp4e6fbVLPpZf27Vkct8DLbUw2AbczLX/KqeG' +
  'VbX/jcHEOLX/RPcYYrUw+mWE2bVLbqjQlbVfRl2pULb/p4e6fbZLJaVDqbZLY+d6aLZLryMxYbYeBjQIiLb/oPjghLYzzBTJNrY0' +
  'Qyhpora0yb+YqbY0lD/aa7dKxX29w7cyRalBhrdfu9Q2ibc0kDSIg7fwT0A0zbcyzJ2IgrdkDOGgvrcs0eJEtrdIDRR9cbcyFiat' +
  'crcvHVQxRrcwiMGbjbdaFyX5jbh4A+VLYLg4RPRsdbggHDZ4urgs52DdPLgvxq4mm7hOFr7Wg7hk7r7g0LgvB/BG07hEsx6mz7gu' +
  'BS8JmbgyIuw7pLhEXSisvLlEyMsjYbkz0M34y7kzmdzElrl4Ed6jcrlibPC1x7liX3QYLLkwrksynblAik90p7kzEdCmyblY6NeX' +
  'wrkvAyLwv7oyaGnI07pIe24GnLo1aqbcjrpLaqbcjrpLe7xpwbrwdjxSfLr/qT5QYroyiW/bZ7osLDGcVLo0pWMttLpczG9DLLpI' +
  'Z7C9grpkTdN0mrogPvxJwro0LigKrrv/aXR0sLsyUZXwQ7v/h8HpqLt4NdMI5Ls1BTDIlrsyt1yEPbtGgHE2O7tFMntk4rsjzKdG' +
  'pbt4asT7nrsvw+44frtk2j1iN7tYG0RtULs1fk3aWbv/fW3nQ7tfwHAJjbv/QaoqlrtChMZOdLsuUC3xQ7ww94bBOrxff7/5tLww' +
  'u8IQYryMWwr2trxYWSLqVrw/byjGoryMrTG7a7wvDTuUTbww0kmOXbwvJ4YK47y0ZZUYQLz/daKKOrx46gEmP7wyzWIhg7x4p2nO' +
  'pLwvd5DBR7wzPZ3Kd7xIaKpXVrz/mR9/c7wwSXlKMrzIyIPWfrxfUa7GwbzI29T/sbwyIlpRer1kPdSHgb1CcffbP70wfCufiL1i' +
  'rV1gPr1iVGczfr0vEXfqK704P4VZOL3/labXar00XAyiMb20kbXtq71kDeOfh708XTFOe77/OlJTcr4yy86xZr5L5QQXQr5SjF2t' +
  'mb4y1XnDjr5FrN+yur5ibBBnOr4yUh8xy744u0aUZL4wHY/ozb5iXakPUL54K/O3ob40Hy+1T78s/z8bQ78yCkm4Ub//pVK6Vr9f' +
  'U4JONb/wKKyAYr//0j6vt78zplylTb81bWBFu79EWsArhL/IPs9PRr+MJ/BWQr82qvmfY78yXRYu579f4EIPd78wO9j6w78utfhj' +
  'LcBKjxU1YsAjEh8zOcAYF50WSsDwIAD5icBFsxhQsMBihV5yWMAuV48BzsBYGKsv08A/E605ZMDwCM/YQMB4wdpRq8BEvPPfbMAj' +
  '/zJwe8HI7F3CqME1voGdXMFIjq6UOME00cp8lcEwOMvld8EwOOYDwcE0MvEIgMF4XjYD1sE7u30SicEi/Yl5LsH/NcGPg8Eyd9s1' +
  'kMG0yyoCs8H/jiz0w8HwAy1fdsFI+8mNvsEc8yG0xsI8VnldiMJ4SJnxScJk+pmRycJAZJyKOcLIY53QTcIu5aF1P8LwrAi4osIw' +
  'WVEqpsIjpLVWNMIsuxJIyML/mRyhgML/9TRHk8Iv20nUbsIsZl00Q8I3sZNHlsIqfqM7LMJcU+GlZ8Jih3XEZcMy/3mjZsNYbphJ' +
  'd8NCJeRUnMMw4efG08MgfhEUu8M/oyCNXsNaKDw8jcMy4aivmcMjwBx7R8QywSWHksQykVPzPcT/rMwnSsRfx8wdSMQy1N7cWcQj' +
  'PfD6QcQdhR0sxsQ/sEC3jcRfjUu1acSMYmm0asQ1K4E0jMQ0xfUtNcQ0fsU8OsQ00dSORMQyJ+impMREtu3gtcQurfw2iMRAqy3x' +
  'xMQ80jntdMQ0Mly5QsRVDKZ4rMS0z90zXMRFwPxDv8R4b0W4nMW0BU07f8Vf16kYaMU0b6odpsUvJAa22cX/BkEUocU1SFz5h8Vi' +
  'crHITcUp6O0fdcU0+SihTMUzULqWXcVcKPK9WcWMhSgtosa0JlAfrcZLbZhewcZkvJPQTsYd4Zc1ccYvUshDncZCgu1R0cZLNPOD' +
  'kcZCEDt8iMbI+1RbX8ZA4rBGvMZ4jyVg1cd40jxBfcf/5m8CtMcz4PTtUcc0Z/hJc8cydi/Kn8dSnsN55cdko8hKecc4q9q42cdS' +
  'pd3Uq8czIPibd8cioR6ntsdI1CaqxMfIiSgNX8dGEJPQUMdGJ6yOS8f/j7CQTsf/XLKb9Mc31tPorscaSOMwuMd4fuhOxsfwSFR8' +
  'O8j/vNhUbsg5OQzg+sgvowxkw8igThpTPMjIaB1zbMigpC3eNshFRTGHjshYhjHDusgsuFlMvcgs/l+2kMhYtm+eU8gsOJp768gs' +
  '/RI3jcg0WEBUwcgeO4abusg8AY1xp8g+3pUDgshcYKzOv8h497yrbchflR2LjslLtiPiQsk0OCZcYcmMuDHekclVMDeYc8n/K1eM' +
  'PMn/xImmRslSLYzROMn/oaPGO8mM2d0Sl8kwEex2bMl4cQtti8kymBozjMl4zSaygMk+oS+HoMlQdzK4oMnwqlL8qMkw2HG4MMk6' +
  '+36PT8l4erBKaMk0OOQ5aMk10vZQQslEjPpIickwMiy2x8lksC29jMnwei+VmclfwTRp3sn/CTlMbcn/P2d988kugLp+VclEKbwH' +
  'SckyI89cQMlIN+ga18lfeesZ3Mlcp+xgr8lEifAyUslkWfy/vcmMUyjqosq0RF2xhMrwJXydfso028mHtMod09eR0Mpcpgp0Vsqg' +
  '6WV+oMoq84XBaMpIiaQGtcpIETIYZMod70+djMouzl2XbMo01J7eQcrIq6eF7spcQ6w4Yso5ZdyQfso17wyjzstS8hUdhMtk3UWq' +
  'Xsv/t4kvOssuSJmhL8u0F6dWQ8ssTrmxbctfssNPs8svGleke8s6BGMALssi8JX1PstCdqP7VMszSLrbhcsvI+jamMs3Rug1Uctk' +
  '4B/URstiVyIynMsvCkPwqcs0mEoJ08s3uGaiOctYTJpKP8tF0AYqsMzI7Ad8LsxkxiVjxMwuySuCn8wy7TO4jMxi6Dejbcx4uz/S' +
  'Tcz/Ml4oiMxkB4X9p8wws5ZARcz/D7se+8xiwsGcncz/H8iFtcxakcjmmcxYvc1NtswycdFCfszIHfALxMwjHAflqcw25hfCjMw2' +
  'HUMBTswyMUqxZ8zwU2wHjswuAtK1mcw7LdLymMw0mNXvTczwcvttSsx4Vzt4mswgr4zrd8xifrRljsyMTjROeMxFU0agNMxk/FU2' +
  'g8wvlHW9Q8xcWrnvYcxKRs29t8z/vtai7sx43uMlNMxYw/gmc8zINvraYswq90ixM802MU5wXM3/J1eEZM3IwqDTgs0ynur5Mc1L' +
  'Ffp/oc0/mACpd80eZRRWPs0dyTuEjc3/ST/XnM089Ezzqs0vKFXbOc3/0nihrM08jp4TWM0s/bobpc0u6r/vqs1I4/Zs68067/jx' +
  'Uc0wbQqCoc00bijobs0gn0H/lM3wAHZ+nM1iuZmhR82gdZsSOM3/v6+qZc3/Et7+eM0eCfArgM1G5wj/is4snS01dc4w8kYHZs4w' +
  '4Jxck85ffahXis48w9nnrc4vSN2Ulc5SYePKsc7/C+95ys402QJJZc4eSBL/h84ue0SChs5YAFh/Rs4weVydhM4w+M8oo84jCDKI' +
  'RM5Ivjcpb86M7VA0YM5ChleJR84u0Fi9S85SMmAtRc40LXHxLc4uqbBjYc5SjcDbgc5fVs1l6M4v9dCUis4uQx4SUs8y8jcchM8y' +
  'qWQRpc8vqn6KP88utJsiqs9ICuzzR88uFPIrv88vRPRyUc9kkx2/Zc9C6CNzqc8vPylO3c8gPTWBzM9iUzV+gs8vwkhig88yiniY' +
  'es9SsIG8N8+02q9IPM/cxvZwXs8zZUIylM/w6UPo089fL0WjUc/c6mE8yc9LRGzvsc9SpHdTX89fRdGDx89FoC9MltBLF0jFktAy' +
  'CU1uPdBLMlSgSND/wl0eL9DwUmxIf9BkwJ+qedBLzuJkjtBEVu2suNAuLP2Ga9B4HEZmitBkxFHLWdC0alMDW9D/hGbaydBfkG4Z' +
  'MNDw0HT+otBiTJOimNBCO69qY9Ayi+GXXNAjb+xFUdBfDf2+gtBSAQ3/qtAyIx7BqdAw0DC+VdAyRz4hMNAwZWWzTNAu2tWj4NAu' +
  'gt1MNtBSg90H0tA/9uH8b9A0YOUnYdA3SvCHvdD/gwOHtNFf5xoH4NFYaD67t9E0/ZjObNFfmafam9FitbnLtNF4FdV2WdEvVdit' +
  'p9Eu0faXjdEiyPd5xtFLHwmhutHIyh4EstEqQECge9EwfVEtTtGMHH6KnNE3WsKnPtEy8t0KtNHIQ/ajhdG0OAjhxNHIFRYH5dFc' +
  'tCXe09Fk4Th/r9Evb0ZOX9FkO1D+kNEw5pd6ydFQ/6AtptEvcqK1Y9FkbKRxS9HctqbvP9HwUrq8eNFGFr5oWNFAPf/90dE66QCO' +
  'Z9J4SjaWTdIuX0ts7dIsYGaXs9I0sJ4Cm9I0n66JXdJYVuHrw9IswfpcktI1d2GIttI1jGYj49I4KJTiUNLISpqDP9L/hOeY5dIw' +
  'jTzhhdLw7mUkftJcVW6LMdIuZ6/fk9J4vcGJV9I1iuXJodIimu5gwtK0OO+PxtJ4R/40WNJkxCbYRtMwHT9Gp9NkpGERW9MsX2me' +
  'PdM3tLyX5tNEX9RZotN4GdazWNMdkwerPtM0yycNS9MvWzpuhNP/3DskedP/mlKAV9Mulmm1zNNc0aneW9P/Jq0vWNP/B7zWPdNk' +
  '78lBoNM4e8x3RtMwXc6I3dNfzt6uptM1CfArgNNCW0X4ddPw5lxZ29MwbGXke9NCz2s7bdN4+XT6StMwmZ33l9M0pp+d3dMd0aTH' +
  'SNNke9GyXNN4PPn5odNYMgEYeNQySgM5t9RfRS6fx9RfhlW5ZdRfzc5iadT/i9tEstQvcBS4hNQyPjukddT/xFHKWdTIVV2SddQ7' +
  '/mKhStREvnucMtR4VqaPcdQwhqlDvNQ/UrxudNSMVsDAetRIO8oHhtRYXQpf1NQ0IiCAntRfIiCAntRfUSJ6uNQwdymQ5dRf+0Cj' +
  'nNT/PFRWOdT/eXY5itRISnijoNQeBKn1pNQ5sKu6LdRS3q8CdNRcgfGBydRQKzbCntRSzk1HWNQex0/oxdRiJlGRV9SMWYfrRtSM' +
  'p6dcQNREWqlDW9TwSMA2htT/h8FtjNQ0TMbaQ9Q0udWUp9RaXw0qo9UywSkbXdW09TAwldVQsTR/jtVk/EmwktVLUFDiU9U5hYhz' +
  'L9XwRJOpNtU085Pc29Uel6vhOdU0yrOZcNVAo7j/tNVfgsOOWdUuSvZkx9Uy9gwentU0Vx2Rp9Xw2yrzXdW0jEcJjtX/ZU10WtXw' +
  'F06vS9X/Tl1kntViuG/ULdVOZoAxidVYOYdrdNUv14deOtUyF5KTzdUgK8mC1NUzoM+PgNVIZ+8ngtX/2P/4o9UeuBP9cNVGkSWK' +
  'xtXwUEHAatViVGIr2tVGX6fvTtU0OcDSl9UyheBGUtU2p+f6yNXwazb1ldZkGEpPY9ZIy1XpfdYsFmdwhtYud8RQc9YzZtAn49Yy' +
  '1dsAldZc2+Z9ZNb/WRaEVtZ4qy8CldY17DG2ltZYfV/eNNbIVWTTVtY0EmUNYNYvmZDndtYgMsHvVdZF2tH5qtY0EeKRjtZL9uYA' +
  'ddZSgOsffdaglutsL9Ysq/JrZdYsWfdFYNY6FiCPuNZfNSDRjNa0rVHWW9aM9WpBi9YgGXzYcdZ4uHxfTtZ4/ZCDxdZYdsVPa9Zc' +
  '4tSzWtY3BBFv1NczNhqtx9cspC2rudc3EjkRudc7LDnUYddk3Tp5ftcqZ1PyPNcy0XFGrdc6iXQ4vddiEIzeOtfIitQijNczeuNo' +
  'UtdiR/Qp+Ncsf/t3Ytdi0vuaQ9dfZTZQLtdAkFd/bdczCGToWtciPaHvPNfIKaynP9dYxscqc9dI6gXAzdeMriXpeNd40SicStd4' +
  'cjl9f9f/iH2wZdc0AI6AuddGZ5RnUtfcmrSxQ9f/iLhTf9cv895ec9dc3uZ32Nf/2edYZdc0D+gOqddCnw8X4dgyRzRUlNgevD4Q' +
  'tdgjjG/er9hL53VCfNgj7IMXmdg0Mo7BZdg2FZTMsNgqu6fkY9gjfdAVsdjwIeC8w9j/E/N29tguUfyDP9hfchSgm9hiRBt8athF' +
  'lxwpQ9hfoB5IYtgyh1e/QthY2nBLudhSa5fRM9gzYJjgyNhO5aeDTtjIjsswRNh41/gU4dgyGQgecdgyZA75pthcWSHL0NgzdzvP' +
  'rdjIZk1HO9iM4WAH4NgezY8Vadgy1aCgw9g+U6m4ndgqUKtewdh4b6zMs9gwQcAgXth4Rdn6bdh41PZtpNg00AXNOtlkqwmUftkj' +
  'rUhii9ks0VyRPNlYj2dFXtm093qEe9kuUpmPP9lLt5laWNkstau4b9lE4ryzOdlG38Up0dlAwc19ntncSNYmStkqYDAcl9lVWDRC' +
  'tNkvzDt8d9n/6D6lgtkw6lfTTNn//ngYttlitoqNmNkiN642V9lkP9iEpNnwvNrLZtlI995Gv9nIPBW+odlL5Cnoe9k0izU5btlL' +
  'VUdkvNku0k3FXtkuHFXAVNlfv2PObtk0EmhUWNlQb25/m9lC6Yk5ctkeVLAzXNn/f+wS59k1uu1jRdk03O/fhtkyUPLhqdli2ALz' +
  'nNogvwcMyNr/DCOYc9pYnCg12to8Oi/lmNpSejzCddpa4UOR4tpkQ2JS39pC4GM+cto0gIQeydo2LIwVp9oqCY6Th9oi37vE4dpE' +
  '9v9MydoY';

/** 解开成 [{ ra 弧度, dec 弧度, mag 星等, kelvin 色温 }] */
export function unpackStars() {
  const bytes = Uint8Array.from(atob(PACKED), (c) => c.charCodeAt(0));
  const view = new DataView(bytes.buffer);
  return Array.from({ length: bytes.length / 6 }, (_, i) => ({
    ra: (view.getUint16(i * 6, true) / 65535) * Math.PI * 2,
    dec: (view.getUint16(i * 6 + 2, true) / 65535 - 0.5) * Math.PI,
    mag: view.getUint8(i * 6 + 4) / 32 - 2,
    kelvin: view.getUint8(i * 6 + 5) * 100,
  }));
}

/** 写名字的星：[序号, 名字] */
export const STAR_NAMES = [
  [0, '天狼星'],
  [1, '老人星'],
  [2, '大角星'],
  [3, '织女星'],
  [4, '五车二'],
  [5, '参宿七'],
  [6, '南河三'],
  [8, '参宿四'],
  [9, '牛郎星'],
  [10, '毕宿五'],
  [11, '心宿二'],
  [12, '角宿一'],
  [13, '北河三'],
  [14, '北落师门'],
  [15, '天津四'],
  [16, '轩辕十四'],
  [129, '昴星团'],
];

/** 四季各一个朝南能看见的星座：名字和连线，数字是星星的序号 */
export const STAR_LINES = [
  ['猎户座', [[8, 20], [8, 44], [20, 58], [58, 22], [22, 44], [44, 47], [58, 5], [5, 47], [8, 271], [271, 20]]],
  ['狮子座', [[16, 263], [263, 91], [91, 242], [242, 412], [412, 149], [91, 85], [85, 53], [53, 217], [217, 16], [85, 217]]],
  ['天蝎座', [[94, 69], [69, 135], [69, 136], [136, 11], [11, 123], [123, 65], [65, 169], [169, 302], [302, 215], [215, 31], [31, 163], [163, 73], [73, 19]]],
  ['飞马座', [[74, 81], [81, 124], [124, 45], [45, 74], [81, 232], [232, 269], [269, 72]]],
];
